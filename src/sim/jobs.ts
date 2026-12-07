import { TICK_MS } from './clock';
import { gainXp } from './ledger';
import { serveCustomer } from './customers';
import { sameTile, type Tile } from './grid';
import { ofKind, type Counter, type Sink } from './items';
import {
  counterAccepts,
  isDone,
  stationById,
  stations,
  stockCounter,
  takeServing,
} from './kitchen';
import { besideTile, isRoomFor, itemOfKindById, route } from './occupancy';
import { RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';
import { faceToward, planRoute } from './walking';
import type { Task, Worker } from './workers';

/**
 * Workers choose their own work. Each tick the open jobs are listed most urgent first, and each
 * goes to the free worker with the shortest walk to it; then every worker carries on with its task.
 * Priority: serve a waiting zombie, carry a finished pot to a counter, carry dirty plates to the
 * sink, cook.
 */
export function updateJobs(state: GameState): void {
  if (state.workers.some(isFree)) {
    for (const { task, at } of openJobs(state)) assignNearest(state, at, task);
  }
  for (const worker of state.workers) if (worker.task) advanceTask(state, worker, worker.task);
  spreadOut(state);
}

/**
 * An idle worker standing in the doorway or on another worker's tile steps to the nearest tile
 * that is clear, so new hires come in and no two workers stand on top of each other.
 */
function spreadOut(state: GameState): void {
  for (const worker of state.workers) {
    if (!isFree(worker) || isRoomFor(state, worker, worker.pos)) continue;
    planRoute(worker, (from) => route(state, from, (t) => isRoomFor(state, worker, t)));
  }
}

/** A job no worker has taken yet: the task, and where the worker must go first. */
interface OpenJob {
  task: Task;
  at: Tile;
}

function openJobs(state: GameState): OpenJob[] {
  const jobs: OpenJob[] = [];
  const taken = new Set(state.workers.map((w) => w.task && jobKey(w.task)));
  const offer = (task: Task, at: Tile): void => {
    if (!taken.has(jobKey(task))) jobs.push({ task, at });
  };

  for (const customer of state.customers) {
    if (customer.stage !== 'waiting') continue;
    const counter = counterWith(state, customer.order);
    if (counter) offer({ kind: 'serve', customerId: customer.id }, counter.tile);
  }
  const cooking = stations(state);
  for (const station of cooking) {
    if (!station.job || !isDone(station.job)) continue;
    if (!findCounter(state, station.job.recipeId, null)) continue; // nowhere to put it yet
    offer({ kind: 'deliver', stationId: station.id, counterId: null }, station.tile);
  }
  const hasSink = state.items.some(ofKind('sink')); // otherwise plates stay on the tables
  for (const table of state.items.filter(ofKind('table'))) {
    if (hasSink && table.dirtyPlates > 0) {
      offer({ kind: 'clear', tableId: table.id, sinkId: null }, table.tile);
    }
  }
  for (const station of cooking) {
    if (station.job && !isDone(station.job)) {
      offer({ kind: 'cook', stationId: station.id }, station.tile);
    }
  }
  return jobs;
}

/** Identifies a job: its kind and what it is for (a deliver's chosen counter doesn't matter). */
function jobKey(task: Task): string {
  switch (task.kind) {
    case 'cook':
    case 'deliver':
      return `${task.kind}:${task.stationId}`;
    case 'serve':
      return `serve:${task.customerId}`;
    case 'clear':
      return `clear:${task.tableId}`;
  }
}

const isFree = (w: Worker): boolean => !w.task && !w.carrying && w.path.length === 0;

/**
 * Gives the task to the free worker with the shortest walk to beside `target`, found with one
 * search outward from the target (ties: the search's fixed order, then lowest id). The worker
 * also gets the route it was found by, so it need not search again.
 */
function assignNearest(state: GameState, target: Tile, task: Task): void {
  const free = state.workers.filter(isFree); // standing still, so on whole tiles
  const freeAt = (t: Tile): Worker | undefined => free.find((w) => sameTile(w.pos, t));
  const path = route(state, target, (t) => freeAt(t) !== undefined);
  const end = path?.at(-1); // never the target itself: no one stands on an item
  const worker = end && freeAt(end);
  if (!path || !worker) return;
  worker.task = task;
  // The search ran target → worker; walk it back, leaving out the worker's own tile.
  worker.path = path.reverse().slice(1);
}

/** A place to walk up to, and what to do there. */
interface Stop {
  tile: Tile;
  /** Nothing to do beyond arriving (e.g. a sink, where carried plates are simply gone). */
  act?: () => void;
}

function advanceTask(state: GameState, worker: Worker, task: Task): void {
  switch (task.kind) {
    case 'cook': {
      const station = stationById(state, task.stationId);
      const job = station?.job;
      if (!station || !job || isDone(job)) return finish(worker); // dish gone or already cooked
      if (!goBeside(state, worker, station.tile)) return; // walking; the timer waits for the cook
      job.remainingMs = Math.max(0, job.remainingMs - TICK_MS);
      if (isDone(job)) {
        gainXp(state, RECIPES[job.recipeId].xp);
        finish(worker);
      }
      return;
    }

    case 'deliver': {
      const station = stationById(state, task.stationId);
      const job = station?.job;
      const pickup: Stop | null =
        station && job && isDone(job)
          ? {
              tile: station.tile,
              act: () => {
                const { servings } = RECIPES[job.recipeId];
                worker.carrying = { kind: 'pot', dish: { recipeId: job.recipeId, servings } };
                delete station.job;
              },
            }
          : null;
      const pot = worker.carrying?.kind === 'pot' ? worker.carrying.dish : null;
      const counter = pot && findCounter(state, pot.recipeId, worker, task.counterId);
      if (counter) task.counterId = counter.id;
      // With no counter free, the worker holds the pot and waits.
      const dropoff: Stop | null =
        counter && pot ? { tile: counter.tile, act: () => stockCounter(counter, pot) } : null;
      return carry(state, worker, pickup, dropoff);
    }

    case 'serve': {
      const customer = state.customers.find((c) => c.id === task.customerId);
      const chair = customer && itemOfKindById(state, customer.chairId, 'chair');
      if (!customer || !chair) return dropAndFinish(worker); // it left
      const counter = customer.stage === 'waiting' ? counterWith(state, customer.order) : undefined;
      const pickup: Stop | null = counter
        ? {
            tile: counter.tile,
            act: () => {
              const recipeId = takeServing(counter);
              worker.carrying = recipeId && { kind: 'serving', recipeId };
            },
          }
        : null;
      const dropoff: Stop = { tile: chair.tile, act: () => serveCustomer(state, customer) };
      return carry(state, worker, pickup, dropoff);
    }

    case 'clear': {
      const table = itemOfKindById(state, task.tableId, 'table');
      const pickup: Stop | null =
        table && table.dirtyPlates > 0
          ? {
              tile: table.tile,
              act: () => {
                worker.carrying = { kind: 'plates', count: table.dirtyPlates };
                table.dirtyPlates = 0;
              },
            }
          : null;
      const sink = findSink(state, table?.tile ?? worker.pos, task.sinkId);
      if (sink) task.sinkId = sink.id;
      // The plates go in the sink and are gone. With no sink, the worker holds them and waits.
      const dropoff: Stop | null = sink ? { tile: sink.tile } : null;
      return carry(state, worker, pickup, dropoff);
    }
  }
}

/**
 * Fetch something from `pickup` and bring it to `dropoff`. A null pickup means there is nothing
 * to fetch any more (the task ends unless already carrying); a null dropoff means nowhere to take
 * it yet (the worker holds it and waits). Arriving at the dropoff hands over what is carried.
 */
function carry(state: GameState, worker: Worker, pickup: Stop | null, dropoff: Stop | null): void {
  if (!worker.carrying) {
    if (!pickup) return finish(worker);
    if (!visit(state, worker, pickup)) return;
  }
  if (dropoff && visit(state, worker, dropoff)) dropAndFinish(worker);
}

/** Walks beside the stop and acts there. True once done. */
function visit(state: GameState, worker: Worker, stop: Stop): boolean {
  if (!goBeside(state, worker, stop.tile)) return false;
  stop.act?.();
  return true;
}

function finish(worker: Worker): void {
  worker.task = null;
}

function dropAndFinish(worker: Worker): void {
  worker.carrying = null;
  finish(worker);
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
 * Where dirty plates go: `preferredId` while that sink is still there (so a worker doesn't turn
 * back when sinks move), otherwise the sink nearest `from` (ties: lowest id).
 */
function findSink(state: GameState, from: Tile, preferredId: number | null): Sink | undefined {
  const sinks = state.items.filter(ofKind('sink'));
  const preferred = sinks.find((s) => s.id === preferredId);
  if (preferred) return preferred;
  const distance = (s: Sink): number =>
    Math.abs(s.tile.col - from.col) + Math.abs(s.tile.row - from.row);
  return sinks.reduce<Sink | undefined>(
    (best, s) => (best && distance(best) <= distance(s) ? best : s),
    undefined,
  );
}

/** A counter with servings of this dish (first by id). */
function counterWith(state: GameState, recipeId: RecipeId): Counter | undefined {
  return state.items.find(
    (i): i is Counter => i.kind === 'counter' && i.dish?.recipeId === recipeId,
  );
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
): Counter | undefined {
  let first: Counter | undefined;
  for (const c of state.items) {
    if (c.kind !== 'counter') continue;
    const usable =
      counterAccepts(c, recipeId) &&
      !state.workers.some(
        (w) =>
          w !== worker &&
          w.task?.kind === 'deliver' &&
          w.task.counterId === c.id &&
          !(w.carrying?.kind === 'pot' && w.carrying.dish.recipeId === recipeId),
      );
    if (!usable) continue;
    if (c.id === preferredId) return c;
    first ??= c;
  }
  return first;
}
