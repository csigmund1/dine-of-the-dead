import { TICK_MS } from './clock';
import { neighbor, type Tile } from './grid';
import { newItem, ofKind, type ItemKind, type ItemOf, type PlacedItem } from './items';
import { stockCounter } from './kitchen';
import { brainsFor, xpForLevel } from './levels';
import type { CookJob } from './kitchen';
import { billOf, createCustomer, type Customer } from './customers';
import type { RecipeId } from './recipes';
import type { CustomerKind } from './vips';
import { createInitialState, tick, type GameState } from './state';
import type { NodeId } from './skillNodes';
import type { Worker } from './workers';

/** Shared helpers for sim unit tests. */

export function itemOfKind<K extends ItemKind>(state: GameState, kind: K): ItemOf<K> {
  const item = state.items.find(ofKind(kind));
  if (!item) throw new Error(`no ${kind} in state`);
  return item;
}

/** Runs ticks until `done` is true and returns how many it took; throws after `max`. */
export function runUntil(state: GameState, done: () => boolean, max = 2000): number {
  for (let i = 0; i < max; i++) {
    if (done()) return i;
    tick(state);
  }
  throw new Error('condition never became true');
}

/** Whether a cook has started working on this dish. */
export const hasStarted = (job: CookJob | undefined): boolean =>
  !!job && job.remainingMs < job.totalMs;

export const stoveOf = (state: GameState) => itemOfKind(state, 'stove');
export const counterOf = (state: GameState) => itemOfKind(state, 'counter');

/** The tile in front of an item: where a worker stands to use a stove, counter or sink. */
export const frontOf = (item: PlacedItem): Tile => neighbor(item.tile, item.facing);

export function firstWorker(state: GameState): Worker {
  const worker = state.workers[0];
  if (!worker) throw new Error('no worker in state');
  return worker;
}

/** Ticks in `ms` of sim time. */
export const ticksFor = (ms: number): number => ms / TICK_MS;

/** Whole ticks it takes for something lasting `ms` (counting the tick it starts on). */
export const ticksSpanning = (ms: number): number => Math.ceil(ticksFor(ms));

/** Puts servings of Brain Burger on the first counter, the way a worker would. */
export function stockBrainBites(state: GameState, servings: number): void {
  stockCounter(counterOf(state), { recipeId: 'brainBurger', servings });
}

/** Keeps only the first table and the first chair, so there is exactly one seat. */
export function oneSeat(state: GameState): GameState {
  const secondTable = state.items.filter(ofKind('table'))[1];
  const secondChair = state.items.filter(ofKind('chair'))[1];
  state.items = state.items.filter((i) => i !== secondTable && i !== secondChair);
  return state;
}

/** Stops zombies coming in on their own, for tests about workers alone. */
export function noArrivals(state: GameState): GameState {
  state.nextArrivalMs = Number.MAX_SAFE_INTEGER;
  return state;
}

/** A new game owning these skill nodes, however they are joined, where no zombies come in. */
export function owning(...ids: readonly NodeId[]): GameState {
  const state = noArrivals(createInitialState());
  state.ownedNodes = [...ids];
  return state;
}

/** Puts the game at `level` with exactly the XP it needs (without the brains and recipes). */
export function atLevel(state: GameState, level: number): GameState {
  state.xp = xpForLevel(level);
  state.level = level;
  return state;
}

/** All the brains granted on the way from level 1 to `level`. */
export function totalBrainsAt(level: number): number {
  let total = 0;
  for (let l = 2; l <= level; l++) total += brainsFor(l);
  return total;
}

/**
 * Sim time between the first two zombies coming in at `level` with these skill nodes, with food
 * and seats for both. The same seed each time, so gaps can be compared.
 */
export function arrivalGap(level: number, ownedNodes: readonly NodeId[] = []): number {
  const state = atLevel(createInitialState(7), level);
  state.ownedNodes = [...ownedNodes];
  state.workers = []; // nobody serves, so the food stays
  stockBrainBites(state, 8);
  tick(state);
  return state.nextArrivalMs - state.simTimeMs;
}

/** Puts a finished pot of Brain Burger on the stove, waiting to be carried to a counter. */
export function finishedPot(state: GameState): void {
  stoveOf(state).job = { recipeId: 'brainBurger', servings: 8, remainingMs: 0, totalMs: 3000 };
}

/** A new game at `level` with plenty of coins, for tests about what can be bought or cooked. */
export function rich(level = 1): GameState {
  const state = atLevel(createInitialState(), level);
  state.coins = 10_000;
  return state;
}

/**
 * Puts an item on a tile with no checks at all: for layouts the game itself would refuse, such as
 * furniture that cuts something off from the door.
 */
export function placeAnyway<K extends ItemKind>(state: GameState, kind: K, tile: Tile): ItemOf<K> {
  const item = newItem(state, kind, tile);
  state.items.push(item);
  return item;
}

/** What a zombie of this kind pays for this dish after waiting `waitedMs`. */
export const pays = (
  state: GameState,
  order: RecipeId,
  waitedMs: number,
  kind: CustomerKind = 'normal',
): number => {
  const { price, tip } = billOf(state, { kind, look: 'zombie', order, servings: 1, waitedMs });
  return price + tip;
};

/** Puts a zombie wanting Brain Burger in a chair (the first), already waiting for `waitedMs`. */
export function seatZombie(
  state: GameState,
  waitedMs = 0,
  chair = itemOfKind(state, 'chair'),
): Customer {
  const zombie: Customer = {
    ...createCustomer({ id: state.nextCustomerId++, chairId: chair.id, order: 'brainBurger' }),
    pos: { ...chair.tile },
    stage: 'waiting',
    waitedMs,
  };
  state.customers.push(zombie);
  return zombie;
}
