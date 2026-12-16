import { hasPower } from './bonuses';
import { isOnFloor, sameTile, type Tile } from './grid';
import { ofKind, type PlacedItem } from './items';
import { cookOneTick, isDone, simmers, stations } from './kitchen';
import { canEnter, isRoomFor, route, workTiles } from './occupancy';
import { findPathFromAny } from './pathfinding';
import type { GameState } from './state';
import { advanceTask, counterWith, findCounter } from './tasks';
import { planRoute } from './walking';
import type { Task, Worker } from './workers';

/**
 * Who does what. Workers choose their own work (how a task is carried out is in tasks.ts). Each
 * tick the open jobs are listed most urgent first, and each goes to the free worker with the
 * shortest walk to it; then every worker carries on with its task.
 * Priority: serve a waiting zombie, carry a finished pot to a counter, carry dirty plates to the
 * sink, cook.
 */
export function updateJobs(state: GameState): void {
  // Dishes that simmer need no worker. This runs before the cooks, so no tick counts twice.
  for (const { job } of stations(state)) if (job && simmers(state, job)) cookOneTick(state, job);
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

/** With Stacked Plates, how many tables a worker clears before going to the sink. */
const STACKED_TABLES = 3;

/** A job no worker has taken yet: the task, and the item the worker must go to first. */
interface OpenJob {
  task: Task;
  at: PlacedItem;
}

function openJobs(state: GameState): OpenJob[] {
  const jobs: OpenJob[] = [];
  const taken = new Set(state.workers.flatMap((w) => (w.task ? jobKeys(w.task) : [])));
  const offer = (task: Task, at: PlacedItem): void => {
    if (!jobKeys(task).some((key) => taken.has(key))) jobs.push({ task, at });
  };

  for (const customer of state.customers) {
    if (customer.stage !== 'waiting') continue;
    const counter = counterWith(state, customer.order);
    if (counter) offer({ kind: 'serve', customerId: customer.id, nextCustomerId: null }, counter);
  }
  const cooking = stations(state);
  for (const station of cooking) {
    if (!station.job || !isDone(station.job)) continue;
    if (!findCounter(state, station.job.recipeId, null)) continue; // nowhere to put it yet
    offer({ kind: 'deliver', stationId: station.id, counterId: null }, station);
  }
  const hasSink = state.items.some(ofKind('sink')); // otherwise plates stay on the tables
  const tablesLeft = hasPower(state, 'stackedPlates') ? STACKED_TABLES : 1;
  for (const table of state.items.filter(ofKind('table'))) {
    if (hasSink && table.dirtyPlates > 0) {
      offer({ kind: 'clear', tableId: table.id, sinkId: null, tablesLeft }, table);
    }
  }
  for (const station of cooking) {
    if (station.job && !isDone(station.job) && !simmers(state, station.job)) {
      offer({ kind: 'cook', stationId: station.id }, station);
    }
  }
  return jobs;
}

/** Identifies the jobs a task covers: its kind and what each is for (not a chosen counter or sink). */
function jobKeys(task: Task): string[] {
  switch (task.kind) {
    case 'cook':
    case 'deliver':
      return [`${task.kind}:${task.stationId}`];
    case 'serve':
      return [task.customerId, task.nextCustomerId].flatMap((id) => (id ? [`serve:${id}`] : []));
    case 'clear':
      return [`clear:${task.tableId}`];
  }
}

const isFree = (w: Worker): boolean => !w.task && !w.carrying && w.path.length === 0;

/**
 * Gives the task to the free worker with the shortest walk to where `item` is used from (see
 * workTiles), found with one search outward from those tiles (ties: the search's fixed order, then
 * lowest id). The worker also gets the route it was found by, so it need not search again.
 */
function assignNearest(state: GameState, item: PlacedItem, task: Task): void {
  const free = state.workers.filter(isFree); // standing still, so on whole tiles
  const freeAt = (t: Tile): Worker | undefined => free.find((w) => sameTile(w.pos, t));
  const enter = (t: Tile): boolean => canEnter(state, t);
  const starts = workTiles(item).filter((t) => isOnFloor(t, state.floorSize) && enter(t));
  const path = findPathFromAny(state.floorSize, starts, (t) => !!freeAt(t), enter);
  const end = path?.at(-1);
  const worker = end && freeAt(end);
  if (!path || !worker) return;
  worker.task = task;
  // The search ran work tile → worker; walk it back, leaving out the worker's own tile.
  worker.path = path.reverse().slice(1);
}
