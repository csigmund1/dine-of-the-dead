import { TICK_MS } from './clock';
import type { Tile } from './grid';
import type { PlacedItem } from './items';
import { counterAccepts, isDone, stockCounter } from './kitchen';
import { besideTile, itemById, route } from './occupancy';
import { RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';
import { faceToward, planRoute } from './walking';
import type { Task, Worker } from './workers';

/**
 * Workers choose their own work. Each tick, free workers take the most urgent job (nearest
 * worker first), then every worker carries on with its task.
 * Job priority: carry a finished pot to a counter, then cook an unfinished dish.
 */
export function updateJobs(state: GameState): void {
  assignJobs(state);
  for (const worker of state.workers) if (worker.task) advanceTask(state, worker, worker.task);
}

function assignJobs(state: GameState): void {
  for (const stove of openStoves(state)) {
    if (!isDone(stove.job)) continue;
    if (!findCounter(state, stove.job.recipeId, null)) continue; // nowhere to put it yet
    assignNearest(state, stove.tile, { kind: 'deliver', stoveId: stove.id, counterId: null });
  }
  for (const stove of openStoves(state)) {
    if (!isDone(stove.job)) assignNearest(state, stove.tile, { kind: 'cook', stoveId: stove.id });
  }
}

/** Stoves with a job that no worker has taken yet. */
function openStoves(state: GameState): Array<PlacedItem & { job: NonNullable<PlacedItem['job']> }> {
  return state.items.filter(
    (i): i is PlacedItem & { job: NonNullable<PlacedItem['job']> } =>
      i.kind === 'stove' && !!i.job && !state.workers.some((w) => w.task?.stoveId === i.id),
  );
}

/** Gives the task to the free worker with the shortest walk to `target` (ties: lowest id). */
function assignNearest(state: GameState, target: Tile, task: Task): void {
  let best: { worker: Worker; steps: number } | null = null;
  for (const worker of state.workers) {
    if (worker.task || worker.carrying || worker.path.length > 0) continue;
    const path = route(state, worker.pos, besideTile(target));
    if (path && (!best || path.length < best.steps)) best = { worker, steps: path.length };
  }
  if (best) best.worker.task = task;
}

function advanceTask(state: GameState, worker: Worker, task: Task): void {
  const stove = itemById(state, task.stoveId);

  if (task.kind === 'cook') {
    const job = stove?.job;
    if (!stove || !job || isDone(job)) return finish(worker); // dish gone or already cooked
    if (!goBeside(state, worker, stove.tile)) return; // walking; the timer waits for the cook
    job.remainingMs = Math.max(0, job.remainingMs - TICK_MS);
    if (isDone(job)) {
      state.xp += RECIPES[job.recipeId].xp;
      finish(worker);
    }
    return;
  }

  // Deliver: first fetch the pot, then take it to a counter.
  if (!worker.carrying) {
    const job = stove?.job;
    if (!stove || !job || !isDone(job)) return finish(worker); // pot gone
    if (!goBeside(state, worker, stove.tile)) return;
    worker.carrying = { recipeId: job.recipeId, servings: RECIPES[job.recipeId].servings };
    delete stove.job;
  }
  const dish = worker.carrying;
  const counter = findCounter(state, dish.recipeId, worker, task.counterId);
  if (!counter) return; // every counter is busy; hold the pot and wait
  task.counterId = counter.id;
  if (!goBeside(state, worker, counter.tile)) return;
  stockCounter(counter, dish);
  worker.carrying = null;
  finish(worker);
}

function finish(worker: Worker): void {
  worker.task = null;
}

/**
 * True once the worker stands beside `target` (and turns to face it). Otherwise keeps it walking
 * there, re-planning if the target moved. If there is no way there, the worker gives up the task
 * so the job can be offered again rather than retrying every tick.
 */
function goBeside(state: GameState, worker: Worker, target: Tile): boolean {
  const beside = besideTile(target);
  const end = worker.path.at(-1);
  if (!end && beside(worker.pos)) {
    faceToward(worker, target);
    return true;
  }
  if (!end || !beside(end)) {
    const found = planRoute(worker, (from) => route(state, from, beside));
    if (!found && !worker.carrying) finish(worker);
  }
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
  let first: PlacedItem | undefined;
  for (const c of state.items) {
    const usable =
      counterAccepts(c, recipeId) &&
      !state.workers.some(
        (w) =>
          w !== worker &&
          w.task?.kind === 'deliver' &&
          w.task.counterId === c.id &&
          w.carrying?.recipeId !== recipeId,
      );
    if (!usable) continue;
    if (c.id === preferredId) return c;
    first ??= c;
  }
  return first;
}
