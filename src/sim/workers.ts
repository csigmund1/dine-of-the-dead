import type { Check } from './check';
import { TICK_MS } from './clock';
import { DOOR_TILE, type Tile } from './grid';
import { spend } from './ledger';
import { STAFF_SLOT_LEVELS } from './levels';
import { atTile, route } from './occupancy';
import type { DishId } from './dishes';
import type { Dish } from './recipes';
import { boosted } from './bonuses';
import type { GameState } from './state';
import { planRoute, stepPerTick, walk, type Walker } from './walking';

/** Walking speed in tiles per second of sim time. */
export const WORKER_SPEED = 2;

/** What a worker can carry: a whole pot, servings of a dish (one for each zombie served, or
 * a Glutton's whole order), or dirty plates. */
export type Cargo =
  | { kind: 'pot'; dish: Dish }
  | { kind: 'serving'; recipeId: DishId; count: number }
  | { kind: 'plates'; count: number };

/** What a worker is doing. Workers pick these up themselves (see jobs.ts). */
export type Task =
  /** Stay at a station until its dish is cooked. */
  | { kind: 'cook'; stationId: number }
  /** Carry a finished pot from a station to a counter (chosen on the way). */
  | { kind: 'deliver'; stationId: number; counterId: number | null }
  /**
   * Carry a zombie's order from a counter to where it sits. With Two Hands the waiter may take one for a
   * second zombie too (`nextCustomerId`, chosen at the counter), served right after the first.
   */
  | { kind: 'serve'; customerId: number; nextCustomerId: number | null }
  /**
   * Carry the dirty plates from a table to a sink (the nearest, chosen on the way). `tablesLeft` is
   * how many tables may still be cleared before going there, this one included: with Stacked Plates
   * the worker moves on to the next dirty table.
   */
  | { kind: 'clear'; tableId: number; sinkId: number | null; tablesLeft: number };

/** Identifies a job: its kind and the station, zombie or table it is for. */
export type JobKey = `${Task['kind']}:${number}`;

/** The jobs a task covers (a chosen counter or sink doesn't count). */
export function jobKeys(task: Task): JobKey[] {
  switch (task.kind) {
    case 'cook':
    case 'deliver':
      return [`${task.kind}:${task.stationId}`];
    case 'serve': {
      const first: JobKey = `serve:${task.customerId}`;
      return task.nextCustomerId === null ? [first] : [first, `serve:${task.nextCustomerId}`];
    }
    case 'clear':
      return [`clear:${task.tableId}`];
  }
}

/** Whether a waiter holds food for two zombies (Two Hands), not one zombie's whole order. */
export const isServingTwo = ({ task }: Worker): boolean =>
  task?.kind === 'serve' && task.nextCustomerId !== null;

/** Every job some worker has taken. */
export const takenJobs = (state: GameState): ReadonlySet<JobKey> =>
  new Set(state.workers.flatMap((w) => (w.task ? jobKeys(w.task) : [])));

/** Taking a load (`pickup`) or leaving it (`dropoff`). */
export const HANDLING_KINDS = ['pickup', 'dropoff'] as const;
export type HandlingKind = (typeof HANDLING_KINDS)[number];

/**
 * A worker standing at a pick-up or drop-off, handling the load before taking or leaving it.
 * `elapsedMs` counts how much of HANDLING_MS is done, including the tick it arrived on. It grows by
 * handlingPerTick, so a faster worker runs through the same motion in fewer ticks.
 */
export interface Handling {
  kind: HandlingKind;
  elapsedMs: number;
}

/**
 * The worker's `place` animation, which the handling is timed by: 7 frames at 8 fps, from holding
 * the load in front to standing empty-handed, with the hands at the counter on frame 2. A drop-off
 * plays it forwards, a pick-up backwards. The game checks that the packed animation matches.
 */
export const PLACE_ANIMATION = { frames: 7, fps: 8, handsDownFrame: 2 } as const;

/** How long one frame of `place` shows. */
export const PLACE_FRAME_MS = 1000 / PLACE_ANIMATION.fps;

/**
 * How long (ms of sim time) a worker stands handling a load: one run of `place`, so it plays out in
 * full before the worker goes.
 */
export const HANDLING_MS = PLACE_ANIMATION.frames * PLACE_FRAME_MS;

/**
 * When, into the handling, the load changes hands: once the frame with the hands at the counter
 * has played (frames 0–2 for a drop-off, 6 down to 2 for a pick-up).
 */
export const HANDOVER_MS: Record<HandlingKind, number> = {
  dropoff: (PLACE_ANIMATION.handsDownFrame + 1) * PLACE_FRAME_MS,
  pickup: (PLACE_ANIMATION.frames - PLACE_ANIMATION.handsDownFrame) * PLACE_FRAME_MS,
};

/** How much of HANDLING_MS a worker gets through in one tick (TICK_MS without bonuses). */
export const handlingPerTick = (state: GameState): number => boosted(state, 'handling', TICK_MS);

/** How fast workers walk here, in tiles per second. */
export const workerSpeed = (state: GameState): number =>
  boosted(state, 'workerSpeed', WORKER_SPEED);

export interface Worker extends Walker {
  id: number;
  task: Task | null;
  carrying: Cargo | null;
  /** Set while standing at a pick-up or drop-off (see HANDLING_MS); null otherwise. */
  handling: Handling | null;
}

export const STARTING_WORKER_TILE: Tile = { col: 2, row: 2 };

/** What each extra worker costs: the 2nd, 3rd, 4th; later ones cost the same as the last. */
export const HIRE_COSTS = [50, 150, 400] as const;
/** The most workers a restaurant can ever have. */
export const MAX_WORKERS = STAFF_SLOT_LEVELS.length;

export type HireResult = 'ok' | 'staffFull' | 'needsLevel' | 'notEnoughCoins';

/** The level at which the next worker can be hired, or null once the staff is as big as it gets. */
export function nextSlotLevel(state: GameState): number | null {
  return STAFF_SLOT_LEVELS[state.workers.length] ?? null;
}

/** What the next worker costs. */
export function hireCost(state: GameState): number {
  const index = Math.min(state.workers.length - 1, HIRE_COSTS.length - 1);
  return HIRE_COSTS[Math.max(0, index)] ?? HIRE_COSTS[0];
}

/** Whether a worker can be hired now: what it costs, or why not. */
export function hireCheck(state: GameState): Check<HireResult, { cost: number }> {
  const slotLevel = nextSlotLevel(state);
  if (slotLevel === null) return { result: 'staffFull' };
  if (slotLevel > state.level) return { result: 'needsLevel' };
  const cost = hireCost(state);
  return state.coins < cost ? { result: 'notEnoughCoins' } : { result: 'ok', cost };
}

/** Pays for a new worker, who walks in through the door. See hireCheck for why it may refuse. */
export function hireWorker(state: GameState): HireResult {
  const check = hireCheck(state);
  if (check.result !== 'ok') return check.result;
  spend(state, check.cost);
  const id = Math.max(0, ...state.workers.map((w) => w.id)) + 1;
  state.workers.push(createWorker(id, DOOR_TILE));
  return 'ok';
}

export function createWorker(id: number, tile: Tile): Worker {
  return {
    id,
    pos: { ...tile },
    path: [],
    facing: 'colPlus',
    task: null,
    carrying: null,
    handling: null,
  };
}

/** Sends a worker to a tile. Returns false if there is no such worker or no route. */
export function sendWorker(state: GameState, workerId: number, goal: Tile): boolean {
  const worker = state.workers.find((w) => w.id === workerId);
  return !!worker && planRoute(worker, (from) => route(state, from, atTile(goal)));
}

/** Moves every worker one tick along its path. */
export function stepWorkers(state: GameState): void {
  const step = stepPerTick(workerSpeed(state));
  for (const worker of state.workers) walk(state, worker, step);
}
