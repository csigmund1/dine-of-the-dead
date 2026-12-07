import type { Check } from './check';
import { DOOR_TILE, type Tile } from './grid';
import { spend } from './ledger';
import { STAFF_SLOT_LEVELS } from './levels';
import { atTile, route } from './occupancy';
import type { Dish, RecipeId } from './recipes';
import type { GameState } from './state';
import { planRoute, stepPerTick, walk, type Walker } from './walking';

/** Walking speed in tiles per second of sim time. */
export const WORKER_SPEED = 2;

/** What a worker can carry: a whole pot, one serving for a zombie, or dirty plates. */
export type Cargo =
  | { kind: 'pot'; dish: Dish }
  | { kind: 'serving'; recipeId: RecipeId }
  | { kind: 'plates'; count: number };

/** What a worker is doing. Workers pick these up themselves (see jobs.ts). */
export type Task =
  /** Stay at a station until its dish is cooked. */
  | { kind: 'cook'; stationId: number }
  /** Carry a finished pot from a station to a counter (chosen on the way). */
  | { kind: 'deliver'; stationId: number; counterId: number | null }
  /** Carry one serving from a counter to a seated zombie. */
  | { kind: 'serve'; customerId: number }
  /** Carry the dirty plates from a table to a sink (the nearest, chosen on the way). */
  | { kind: 'clear'; tableId: number; sinkId: number | null };

export interface Worker extends Walker {
  id: number;
  task: Task | null;
  carrying: Cargo | null;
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
  return { id, pos: { ...tile }, path: [], facing: 'colPlus', task: null, carrying: null };
}

/** Sends a worker to a tile. Returns false if there is no such worker or no route. */
export function sendWorker(state: GameState, workerId: number, goal: Tile): boolean {
  const worker = state.workers.find((w) => w.id === workerId);
  return !!worker && planRoute(worker, (from) => route(state, from, atTile(goal)));
}

/** Moves every worker one tick along its path. */
export function stepWorkers(state: GameState): void {
  for (const worker of state.workers) walk(state, worker, stepPerTick(WORKER_SPEED));
}
