import { TICK_MS } from './clock';
import type { Tile } from './grid';
import type { PlacedItem } from './items';
import { counterAccepts, stockCounter } from './kitchen';
import { routeBeside } from './occupancy';
import { besideTile } from './pathfinding';
import { RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';
import { faceToward, planRoute, type Worker } from './workers';

/**
 * Workers choose their own work. Each tick, free workers take the most urgent job (nearest
 * worker first), then every worker carries on with its task.
 * Job priority: carry a finished pot to a counter, then start a queued dish.
 */
export function updateJobs(state: GameState): void {
  assignJobs(state);
  for (const worker of state.workers) if (worker.task) advanceTask(state, worker);
}

function assignJobs(state: GameState): void {
  for (const stove of stoves(state)) {
    if (stove.job?.stage !== 'done' || isClaimed(state, stove)) continue;
    if (!findCounter(state, stove.job.recipeId, null)) continue; // nowhere to put it yet
    assignNearest(state, stove.tile, { kind: 'deliver', stoveId: stove.id, counterId: null });
  }
  for (const stove of stoves(state)) {
    if (stove.job?.stage !== 'waiting' || isClaimed(state, stove)) continue;
    assignNearest(state, stove.tile, { kind: 'cook', stoveId: stove.id });
  }
}

/** Gives the task to the free worker with the shortest walk to `target` (ties: lowest id). */
function assignNearest(state: GameState, target: Tile, task: NonNullable<Worker['task']>): void {
  let best: { worker: Worker; steps: number } | null = null;
  for (const worker of state.workers) {
    if (worker.task || worker.carrying || worker.path.length > 0) continue;
    const route = routeBeside(state, worker.pos, target);
    if (route && (!best || route.length < best.steps)) best = { worker, steps: route.length };
  }
  if (best) best.worker.task = task;
}

function advanceTask(state: GameState, worker: Worker): void {
  const task = worker.task;
  if (!task) return;
  const stove = itemById(state, task.stoveId);
  const drop = (): void => {
    worker.task = null;
  };

  if (task.kind === 'cook') {
    const job = stove?.job;
    if (!stove || !job || job.stage === 'done') return drop(); // dish gone or already cooked
    if (!reachBeside(state, worker, stove.tile)) return; // walking; the timer waits for the cook
    faceToward(worker, stove.tile);
    job.stage = 'cooking';
    job.remainingMs -= TICK_MS;
    if (job.remainingMs <= 0) {
      job.stage = 'done';
      job.remainingMs = 0;
      state.xp += RECIPES[job.recipeId].xp;
      drop();
    }
    return;
  }

  // Deliver: first fetch the pot, then take it to a counter.
  if (!worker.carrying) {
    const job = stove?.job;
    if (!stove || job?.stage !== 'done') return drop(); // pot gone
    if (!reachBeside(state, worker, stove.tile)) return;
    faceToward(worker, stove.tile);
    worker.carrying = { recipeId: job.recipeId, servings: RECIPES[job.recipeId].servings };
    delete stove.job;
  }
  const dish = worker.carrying;
  const counter = findCounter(state, dish.recipeId, worker, task.counterId);
  if (!counter) return; // every counter is busy; hold the pot and wait
  task.counterId = counter.id;
  if (!reachBeside(state, worker, counter.tile)) return;
  faceToward(worker, counter.tile);
  stockCounter(counter, dish);
  worker.carrying = null;
  drop();
}

/**
 * True once the worker stands beside `target`. Otherwise keeps it walking there, re-planning
 * if the target moved or the way is blocked.
 */
function reachBeside(state: GameState, worker: Worker, target: Tile): boolean {
  const beside = besideTile(target);
  const end = worker.path.at(-1);
  if (end) {
    if (!beside(end)) planRoute(worker, (from) => routeBeside(state, from, target));
    return false;
  }
  if (beside(worker.pos)) return true;
  planRoute(worker, (from) => routeBeside(state, from, target));
  return false;
}

/**
 * A counter that will take this dish and that no other worker is heading to with a different
 * dish. Prefers `preferredId` while it still qualifies; otherwise the first by id.
 */
function findCounter(
  state: GameState,
  recipeId: RecipeId,
  worker: Worker | null,
  preferredId: number | null = null,
): PlacedItem | undefined {
  const usable = (c: PlacedItem): boolean =>
    counterAccepts(c, recipeId) &&
    !state.workers.some(
      (w) =>
        w !== worker &&
        w.task?.kind === 'deliver' &&
        w.task.counterId === c.id &&
        w.carrying?.recipeId !== recipeId,
    );
  const counters = state.items.filter(usable);
  return counters.find((c) => c.id === preferredId) ?? counters[0];
}

function stoves(state: GameState): PlacedItem[] {
  return state.items.filter((i) => i.kind === 'stove');
}

function isClaimed(state: GameState, stove: PlacedItem): boolean {
  return state.workers.some((w) => w.task?.stoveId === stove.id);
}

function itemById(state: GameState, id: number): PlacedItem | undefined {
  return state.items.find((i) => i.id === id);
}
