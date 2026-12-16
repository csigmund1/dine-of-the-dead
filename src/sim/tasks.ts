import { TICK_MS } from './clock';
import { customerTable, serveCustomer } from './customers';
import type { Tile } from './grid';
import { ofKind, type Counter, type PlacedItem, type Sink } from './items';
import { counterAccepts, isDone, stationById, stockCounter, takeServing } from './kitchen';
import { gainXp } from './ledger';
import { atWorkTile, isRoomFor, itemOfKindById, route } from './occupancy';
import { RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';
import { faceToward, planRoute } from './walking';
import {
  HANDLING_MS,
  handlingPerTick,
  HANDOVER_MS,
  type HandlingKind,
  type Task,
  type Worker,
} from './workers';

/** How a worker carries out the task it took (see jobs.ts for how tasks are handed out). */

/** An item to walk up to (see workTiles for where the worker stands), and what to do there. */
interface Stop {
  item: PlacedItem;
  /** Nothing to do beyond arriving (e.g. a sink, where carried plates are simply gone). */
  act?: () => void;
}

/** One tick of work on the worker's task. */
export function advanceTask(state: GameState, worker: Worker, task: Task): void {
  switch (task.kind) {
    case 'cook': {
      const station = stationById(state, task.stationId);
      const job = station?.job;
      if (!station || !job || isDone(job)) return finish(worker); // dish gone or already cooked
      if (!goToWork(state, worker, station)) return; // walking; the timer waits for the cook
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
              item: station,
              act: () => {
                const { recipeId, servings } = job;
                worker.carrying = { kind: 'pot', dish: { recipeId, servings } };
                delete station.job;
              },
            }
          : null;
      const pot = worker.carrying?.kind === 'pot' ? worker.carrying.dish : null;
      const counter = pot && findCounter(state, pot.recipeId, worker, task.counterId);
      if (counter) task.counterId = counter.id;
      // With no counter free, the worker holds the pot and waits.
      const dropoff: Stop | null =
        counter && pot ? { item: counter, act: () => stockCounter(counter, pot) } : null;
      return carry(state, worker, pickup, dropoff);
    }

    case 'serve': {
      const customer = state.customers.find((c) => c.id === task.customerId);
      const chair = customer && itemOfKindById(state, customer.chairId, 'chair');
      if (!customer || !chair) return dropAndFinish(worker); // it left
      const counter = customer.stage === 'waiting' ? counterWith(state, customer.order) : undefined;
      const pickup: Stop | null = counter
        ? {
            item: counter,
            act: () => {
              const recipeId = takeServing(counter);
              worker.carrying = recipeId && { kind: 'serving', recipeId };
            },
          }
        : null;
      // The food goes on the table, from whichever side is nearest (the chair if the table is gone).
      const table = customerTable(state, customer);
      const dropoff: Stop = { item: table ?? chair, act: () => serveCustomer(state, customer) };
      return carry(state, worker, pickup, dropoff);
    }

    case 'clear': {
      const table = itemOfKindById(state, task.tableId, 'table');
      const pickup: Stop | null =
        table && table.dirtyPlates > 0
          ? {
              item: table,
              act: () => {
                worker.carrying = { kind: 'plates', count: table.dirtyPlates };
                table.dirtyPlates = 0;
              },
            }
          : null;
      const sink = findSink(state, table?.tile ?? worker.pos, task.sinkId);
      if (sink) task.sinkId = sink.id;
      // The plates go in the sink and are gone. With no sink, the worker holds them and waits.
      const dropoff: Stop | null = sink ? { item: sink } : null;
      return carry(state, worker, pickup, dropoff);
    }
  }
}

/**
 * Fetch something from `pickup` and bring it to `dropoff`. A null pickup means there is nothing
 * to fetch any more (the task ends unless already carrying); a null dropoff means nowhere to take
 * it yet (the worker holds it and waits). At each end the worker stands handling the load for
 * HANDLING_MS; the load changes hands partway (HANDOVER_MS), and the worker goes once it is over.
 */
function carry(state: GameState, worker: Worker, pickup: Stop | null, dropoff: Stop | null): void {
  const handling = worker.handling;
  if (handling && handling.elapsedMs >= HANDOVER_MS[handling.kind]) {
    // The load has changed hands (the stop may be gone): finish the motion where it stands.
    handling.elapsedMs += handlingPerTick(state);
    if (handling.elapsedMs < HANDLING_MS) return;
    worker.handling = null;
    if (handling.kind === 'dropoff') return finish(worker);
  }
  if (!worker.carrying) {
    if (!pickup) return finish(worker);
    return visit(state, worker, pickup, 'pickup');
  }
  if (dropoff) visit(state, worker, dropoff, 'dropoff');
}

/**
 * Walks up to the stop and handles the load there, acting (`stop.act`, and for a drop-off letting
 * go of the load) at the handover. The handling starts again if the worker has to move on first.
 * The handover always comes before the end of the handling, which `carry` sees to.
 */
function visit(state: GameState, worker: Worker, stop: Stop, kind: HandlingKind): void {
  if (!goToWork(state, worker, stop.item)) {
    worker.handling = null;
    return;
  }
  const handling =
    worker.handling?.kind === kind ? worker.handling : (worker.handling = { kind, elapsedMs: 0 });
  handling.elapsedMs += handlingPerTick(state);
  if (handling.elapsedMs < HANDOVER_MS[kind]) return;
  stop.act?.();
  if (kind === 'dropoff') worker.carrying = null;
}

function finish(worker: Worker): void {
  worker.task = null;
  worker.handling = null;
}

function dropAndFinish(worker: Worker): void {
  worker.carrying = null;
  finish(worker);
}

/**
 * True once the worker stands where `item` is used from (see workTiles) and turns to face it.
 * Otherwise keeps it walking there, re-planning if the item moved or turned. Of those tiles it
 * heads for the nearest that no other worker is on or heading for (see isRoomFor), and only shares
 * one when there is no other. If there is no way there at all, the worker gives up the task so the
 * job can be offered again rather than retrying every tick.
 */
function goToWork(state: GameState, worker: Worker, item: PlacedItem): boolean {
  const atWork = atWorkTile(item);
  const free = (t: Tile): boolean => atWork(t) && isRoomFor(state, worker, t);
  const end = worker.path.at(-1);
  if (!end && atWork(worker.pos)) {
    faceToward(worker, item.tile);
    return true;
  }
  if (!end || !atWork(end)) {
    const found = planRoute(
      worker,
      (from) => route(state, from, free) ?? route(state, from, atWork),
    );
    if (!found && !worker.carrying) finish(worker);
  } else if (!isRoomFor(state, worker, end)) {
    // Someone else is on or heading for that tile: switch to a free one if there is one.
    planRoute(worker, (from) => route(state, from, free));
  }
  return false;
}

/**
 * The candidate with `preferredId`, while it is still one of them: a worker keeps the sink or
 * counter it chose on the way, rather than turning back whenever furniture moves.
 */
function keepPreferred<T extends { id: number }>(
  candidates: readonly T[],
  preferredId: number | null,
): T | undefined {
  return candidates.find((c) => c.id === preferredId);
}

/**
 * Where dirty plates go: the sink chosen before (see keepPreferred), otherwise the sink with the
 * shortest walk from `from` (ties: lowest id).
 */
function findSink(state: GameState, from: Tile, preferredId: number | null): Sink | undefined {
  const sinks = state.items.filter(ofKind('sink'));
  const usedFrom = sinks.map((sink) => ({ sink, at: atWorkTile(sink) }));
  const sinkUsedFrom = (t: Tile): Sink | undefined => usedFrom.find(({ at }) => at(t))?.sink;
  const nearest = (): Sink | undefined => {
    const end = route(state, from, (t) => sinkUsedFrom(t) !== undefined)?.at(-1);
    return end && sinkUsedFrom(end);
  };
  return keepPreferred(sinks, preferredId) ?? nearest();
}

/** A counter with servings of this dish (first by id). */
export function counterWith(state: GameState, recipeId: RecipeId): Counter | undefined {
  return state.items.find(
    (i): i is Counter => i.kind === 'counter' && i.dish?.recipeId === recipeId,
  );
}

/**
 * Where a pot goes: a counter that will take this dish and that no other worker is heading to with
 * a different dish. The one chosen before (see keepPreferred), otherwise the first by id.
 * `worker` is the one carrying the pot (null when only checking that there is somewhere to go).
 */
export function findCounter(
  state: GameState,
  recipeId: RecipeId,
  worker: Worker | null,
  preferredId: number | null = null,
): Counter | undefined {
  const heldForOtherDish = (counter: Counter): boolean =>
    state.workers.some(
      (w) =>
        w !== worker &&
        w.task?.kind === 'deliver' &&
        w.task.counterId === counter.id &&
        !(w.carrying?.kind === 'pot' && w.carrying.dish.recipeId === recipeId),
    );
  const usable = state.items
    .filter(ofKind('counter'))
    .filter((c) => counterAccepts(c, recipeId) && !heldForOtherDish(c));
  return keepPreferred(usable, preferredId) ?? usable[0];
}
