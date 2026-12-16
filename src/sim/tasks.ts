import { hasPower } from './bonuses';
import { customerTable, serveCustomer, type Customer } from './customers';
import { tileDistance, type Tile } from './grid';
import { ofKind, type Counter, type PlacedItem, type Sink, type Table } from './items';
import {
  cookOneTick,
  counterAccepts,
  isDone,
  simmers,
  stationById,
  stockCounter,
  takeServing,
} from './kitchen';
import { atWorkTile, isRoomFor, itemOfKindById, route } from './occupancy';
import type { RecipeId } from './recipes';
import type { GameState } from './state';
import { faceToward, planRoute } from './walking';
import {
  HANDLING_MS,
  handlingPerTick,
  HANDOVER_MS,
  type Cargo,
  type HandlingKind,
  type Task,
  type Worker,
} from './workers';

/** How a worker carries out the task it took (see jobs.ts for how tasks are handed out). */

/** An item to walk up to (see workTiles for where the worker stands), and what to do there. */
interface Stop {
  item: PlacedItem;
  /**
   * Done at the handover; returns what the worker then holds. Without it the worker just lets go
   * (e.g. at a sink, where carried plates are simply gone).
   */
  act?: () => Cargo | null;
}

/** One tick of work on the worker's task. */
export function advanceTask(state: GameState, worker: Worker, task: Task): void {
  switch (task.kind) {
    case 'cook': {
      const station = stationById(state, task.stationId);
      const job = station?.job;
      // The dish is gone, already cooked, or no longer needs a cook.
      if (!station || !job || isDone(job) || simmers(state, job)) return finish(worker);
      if (!goToWork(state, worker, station)) return; // walking; the timer waits for the cook
      cookOneTick(state, job);
      if (isDone(job) || simmers(state, job)) finish(worker);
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
                delete station.job;
                return { kind: 'pot', dish: { recipeId, servings } };
              },
            }
          : null;
      const pot = worker.carrying?.kind === 'pot' ? worker.carrying.dish : null;
      const counter = pot && findCounter(state, pot.recipeId, worker, task.counterId);
      if (counter) task.counterId = counter.id;
      // With no counter free, the worker holds the pot and waits.
      const dropoff: Stop | null =
        counter && pot
          ? {
              item: counter,
              act: () => {
                stockCounter(counter, pot);
                return null;
              },
            }
          : null;
      return carry(state, worker, pickup, dropoff);
    }

    case 'serve': {
      const customer = state.customers.find((c) => c.id === task.customerId);
      const chair = customer && itemOfKindById(state, customer.chairId, 'chair');
      if (!customer || !chair) {
        // It left. Anyone still waiting for the second serving gets that.
        if (!serveNext(worker, task)) dropAndFinish(worker);
        return;
      }
      const counter = customer.stage === 'waiting' ? counterWith(state, customer.order) : undefined;
      const pickup: Stop | null = counter
        ? {
            item: counter,
            act: () => {
              const recipeId = takeServing(counter);
              if (!recipeId) return null;
              const next = hasPower(state, 'twoHands') ? alsoWaiting(state, customer) : undefined;
              if (!next || !takeServing(counter)) return { kind: 'serving', recipeId, count: 1 };
              task.nextCustomerId = next.id;
              return { kind: 'serving', recipeId, count: 2 };
            },
          }
        : null;
      // The food goes on the table, from whichever side is nearest (the chair if the table is gone).
      const table = customerTable(state, customer);
      const dropoff: Stop = {
        item: table ?? chair,
        act: () => {
          serveCustomer(state, customer);
          return serveNext(worker, task) ? worker.carrying : null;
        },
      };
      return carry(state, worker, pickup, dropoff);
    }

    case 'clear': {
      const table = itemOfKindById(state, task.tableId, 'table');
      const pickup: Stop | null =
        table && table.dirtyPlates > 0
          ? {
              item: table,
              act: () => {
                const held = worker.carrying?.kind === 'plates' ? worker.carrying.count : 0;
                const count = held + table.dirtyPlates;
                table.dirtyPlates = 0;
                moveOnToNextTable(state, table, task);
                return { kind: 'plates', count };
              },
            }
          : null;
      const sink = findSink(state, table?.tile ?? worker.pos, task.sinkId);
      if (sink) task.sinkId = sink.id;
      // The plates go in the sink and are gone. With no sink, the worker holds them and waits.
      const dropoff: Stop | null = sink ? { item: sink } : null;
      return carry(state, worker, pickup, dropoff, task.tablesLeft > 0);
    }
  }
}

/**
 * Turns the waiter to the second zombie it has food for (Two Hands). False if there is none.
 */
function serveNext(worker: Worker, task: Task & { kind: 'serve' }): boolean {
  if (task.nextCustomerId === null || worker.carrying?.kind !== 'serving') return false;
  task.customerId = task.nextCustomerId;
  task.nextCustomerId = null;
  worker.carrying = { ...worker.carrying, count: 1 };
  return true;
}

/** Another zombie waiting for the same dish that no worker is serving yet: the longest waiting. */
function alsoWaiting(state: GameState, customer: Customer): Customer | undefined {
  const served = new Set(
    state.workers.flatMap(({ task }) =>
      task?.kind === 'serve' ? [task.customerId, task.nextCustomerId] : [],
    ),
  );
  return state.customers
    .filter((c) => c.stage === 'waiting' && c.order === customer.order && !served.has(c.id))
    .sort((a, b) => b.waitedMs - a.waitedMs)[0];
}

/**
 * After clearing `table`: on to the dirty table nearest it that no worker is clearing, if the
 * worker may take more (Stacked Plates); otherwise the plates go to the sink.
 */
function moveOnToNextTable(state: GameState, table: Table, task: Task & { kind: 'clear' }): void {
  const taken = new Set(state.workers.map((w) => w.task?.kind === 'clear' && w.task.tableId));
  const next =
    task.tablesLeft > 1
      ? state.items
          .filter(ofKind('table'))
          .filter((t) => t.dirtyPlates > 0 && !taken.has(t.id))
          .sort((a, b) => tileDistance(a.tile, table.tile) - tileDistance(b.tile, table.tile))[0]
      : undefined;
  task.tablesLeft = next ? task.tablesLeft - 1 : 0;
  if (!next) return;
  task.tableId = next.id;
  task.sinkId = null; // the sink nearest the last table, not the first
}

/**
 * Fetch something from `pickup` and bring it to `dropoff`. A null pickup means there is nothing
 * to fetch any more (the task ends unless already carrying); a null dropoff means nowhere to take
 * it yet (the worker holds it and waits). At each end the worker stands handling the load for
 * HANDLING_MS; the load changes hands partway (HANDOVER_MS), and the worker goes once it is over.
 * The task ends with the drop-off that leaves it empty-handed. With `collecting`, a worker already
 * carrying something goes to `pickup` for more first.
 */
function carry(
  state: GameState,
  worker: Worker,
  pickup: Stop | null,
  dropoff: Stop | null,
  collecting = false,
): void {
  const handling = worker.handling;
  if (handling && handling.elapsedMs >= HANDOVER_MS[handling.kind]) {
    // The load has changed hands (the stop may be gone): finish the motion where it stands.
    handling.elapsedMs += handlingPerTick(state);
    if (handling.elapsedMs < HANDLING_MS) return;
    worker.handling = null;
    if (handling.kind === 'dropoff' && !worker.carrying) return finish(worker);
  }
  if (!worker.carrying || (collecting && pickup)) {
    if (!pickup) return finish(worker);
    return visit(state, worker, pickup, 'pickup');
  }
  if (dropoff) visit(state, worker, dropoff, 'dropoff');
}

/**
 * Walks up to the stop and handles the load there, acting (`stop.act`) at the handover. The handling starts again if the worker has to move on first.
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
  worker.carrying = stop.act?.() ?? null;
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
