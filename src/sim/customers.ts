import { TICK_MS } from './clock';
import { DOOR_TILE, sameTile, type Tile } from './grid';
import { ofKind, type Chair, type Table } from './items';
import { stockedCounters } from './kitchen';
import { atTile, besideTile, itemOfKindById, route } from './occupancy';
import { earn, gainXp, type SimEvent } from './ledger';
import { pickRandom, randomBetween } from './random';
import { RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';
import { faceToward, planRoute, stepPerTick, walk, type Walker } from './walking';

/** Zombies shamble: tiles per second. */
export const CUSTOMER_SPEED = 1;
/** How long a seated zombie waits for food before leaving without paying. */
export const PATIENCE_MS = 60_000;
/** At level 1, time from one arrival to the next is picked at random in this range. */
export const ARRIVAL_GAP_MS = { min: 8_000, max: 16_000 } as const;
/** Each level above 1 makes zombies come this much more often (0.1 = 10% more arrivals). */
export const ARRIVAL_SPEEDUP_PER_LEVEL = 0.1;
/** When no one can come in yet (no food or seat), check again after this long. */
const ADMIT_RETRY_MS = 1_000;
/** How long a served zombie takes to eat before paying and leaving. */
export const EAT_MS = 10_000;
/** The biggest tip, as a share of the price, for food served without any wait. */
export const MAX_TIP_RATE = 0.5;
/** XP for each serving handed to a zombie. */
export const SERVE_XP = 1;

/** Walking to its chair, seated waiting for food, eating, or walking out through the door. */
export const CUSTOMER_STAGES = ['arriving', 'waiting', 'eating', 'leaving'] as const;

export interface Customer extends Walker {
  id: number;
  stage: (typeof CUSTOMER_STAGES)[number];
  /** The chair it is heading for or sitting on. */
  chairId: number;
  /** The dish it wants, chosen from what was on the counters when it came in. */
  order: RecipeId;
  /**
   * Time spent seated without food. At PATIENCE_MS it gives up and leaves, unless a worker is
   * already bringing its food. Sets the tip.
   */
  waitedMs: number;
  /** Time spent eating. At EAT_MS it pays and leaves. */
  eatingMs: number;
}

/** How much patience is left after waiting `waitedMs`: 1 (just sat down) to 0 (run out). */
export function patienceLeft(waitedMs: number): number {
  return Math.max(0, 1 - waitedMs / PATIENCE_MS);
}

/** What a zombie pays for one serving: the price plus a tip that shrinks the longer it waited. */
export function payment(recipeId: RecipeId, waitedMs: number): number {
  const { price } = RECIPES[recipeId];
  return price + Math.round(price * MAX_TIP_RATE * patienceLeft(waitedMs));
}

/** A worker hands the zombie its food. */
export function serveCustomer(state: GameState, customer: Customer): void {
  customer.stage = 'eating';
  gainXp(state, SERVE_XP);
}

/** The table a customer eats at: the one beside its chair. */
export function customerTable(state: GameState, customer: Customer): Table | undefined {
  const chair = itemOfKindById(state, customer.chairId, 'chair');
  return chair && tableBeside(state, chair.tile);
}

/** A zombie just in through the door, about to walk `path` to its chair. */
export function createCustomer(
  id: number,
  chairId: number,
  order: RecipeId,
  path: Tile[] = [],
): Customer {
  return {
    id,
    pos: { ...DOOR_TILE },
    path,
    facing: 'colPlus',
    stage: 'arriving',
    chairId,
    order,
    waitedMs: 0,
    eatingMs: 0,
  };
}

/**
 * Customers walk, sit, wait and leave; then a new one may come in. A zombie only comes in when
 * there is a free seat it can reach and a dish on the counters that no one else has claimed.
 */
export function updateCustomers(state: GameState, events: SimEvent[]): void {
  for (const customer of state.customers) {
    // Only an arriving customer needs its chair: it may step onto it and follows it if moved.
    const chair =
      customer.stage === 'arriving' ? itemOfKindById(state, customer.chairId, 'chair') : undefined;
    walk(state, customer, stepPerTick(CUSTOMER_SPEED), chair?.tile);
    advance(state, customer, chair, events);
  }
  if (state.customers.some(hasLeft)) state.customers = state.customers.filter((c) => !hasLeft(c));
  admitCustomer(state);
}

/** `chair` is the customer's chair while it is arriving, otherwise undefined. */
function advance(
  state: GameState,
  customer: Customer,
  chair: Chair | undefined,
  events: SimEvent[],
): void {
  switch (customer.stage) {
    case 'arriving': {
      if (!chair) return leave(state, customer);
      if (customer.path.length === 0 && sameTile(customer.pos, chair.tile)) {
        customer.stage = 'waiting';
        const table = tableBeside(state, chair.tile);
        if (table) faceToward(customer, table.tile);
        return;
      }
      // The chair was moved (edit mode) or the way was blocked: head for where it is now.
      const end = customer.path.at(-1);
      if (end && sameTile(end, chair.tile)) return;
      const found = planRoute(customer, (from) =>
        route(state, from, atTile(chair.tile), chair.tile),
      );
      if (!found) leave(state, customer);
      return;
    }
    case 'waiting':
      customer.waitedMs += TICK_MS;
      if (customer.waitedMs >= PATIENCE_MS && !foodOnTheWay(state, customer)) {
        leave(state, customer);
      }
      return;
    case 'eating': {
      customer.eatingMs += TICK_MS;
      if (customer.eatingMs < EAT_MS) return;
      earn(state, events, payment(customer.order, customer.waitedMs), customer.id);
      const table = customerTable(state, customer);
      if (table) table.dirtyPlates += 1;
      return leave(state, customer);
    }
    case 'leaving':
      // Retries each tick if furniture has walled the customer in.
      if (customer.path.length === 0 && !sameTile(customer.pos, DOOR_TILE))
        headForDoor(state, customer);
      return;
  }
}

function leave(state: GameState, customer: Customer): void {
  customer.stage = 'leaving';
  headForDoor(state, customer);
}

function headForDoor(state: GameState, customer: Customer): void {
  planRoute(customer, (from) => route(state, from, atTile(DOOR_TILE)));
}

const hasLeft = (c: Customer): boolean =>
  c.stage === 'leaving' && c.path.length === 0 && sameTile(c.pos, DOOR_TILE);

function admitCustomer(state: GameState): void {
  if (state.simTimeMs < state.nextArrivalMs) return;
  // Until someone can come in, check again a little later rather than every tick.
  state.nextArrivalMs = state.simTimeMs + ADMIT_RETRY_MS;
  const dishes = unclaimedDishes(state); // cheap, so checked before the route searches
  if (dishes.length === 0) return;
  const seats = freeSeats(state)
    .map((chair) => ({ chair, path: route(state, DOOR_TILE, atTile(chair.tile), chair.tile) }))
    .filter((s): s is { chair: Chair; path: Tile[] } => s.path !== null);
  const seat = pickRandom(state, seats);
  const order = seat && pickRandom(state, dishes);
  if (!seat || !order) return;
  state.customers.push(createCustomer(state.nextCustomerId++, seat.chair.id, order, seat.path));
  const gap =
    randomBetween(state, ARRIVAL_GAP_MS.min, ARRIVAL_GAP_MS.max) / arrivalSpeedup(state.level);
  state.nextArrivalMs = state.simTimeMs + Math.round(gap);
}

/** How many times more often zombies come at `level` than at level 1. */
export const arrivalSpeedup = (level: number): number =>
  1 + ARRIVAL_SPEEDUP_PER_LEVEL * (level - 1);

/** Chairs with a table beside them: the places a zombie can eat. */
export function seats(state: GameState): Chair[] {
  return state.items.filter(ofKind('chair')).filter((c) => tableBeside(state, c.tile));
}

/**
 * A seat is a chair beside a clean table (no dirty plates). It is free if no customer is coming
 * to or sitting on it.
 */
function freeSeats(state: GameState): Chair[] {
  return state.items
    .filter(ofKind('chair'))
    .filter(
      (chair) =>
        tableBeside(state, chair.tile)?.dirtyPlates === 0 &&
        !state.customers.some((c) => c.chairId === chair.id && c.stage !== 'leaving'),
    );
}

function tableBeside(state: GameState, tile: Tile): Table | undefined {
  const beside = besideTile(tile);
  return state.items.find((i): i is Table => i.kind === 'table' && beside(i.tile));
}

/** Whether a worker is already carrying this customer's food to it. */
function foodOnTheWay(state: GameState, customer: Customer): boolean {
  return state.workers.some(
    (w) => w.task?.kind === 'serve' && w.task.customerId === customer.id && w.carrying !== null,
  );
}

/**
 * Dishes on the counters with more servings than customers already waiting for them. (A serving
 * a worker has picked up is off the counter and no longer counted against its customer.)
 */
export function unclaimedDishes(state: GameState): RecipeId[] {
  const servings = new Map<RecipeId, number>();
  for (const { dish } of stockedCounters(state)) {
    servings.set(dish.recipeId, (servings.get(dish.recipeId) ?? 0) + dish.servings);
  }
  for (const c of state.customers) {
    const stillNeedsServing =
      (c.stage === 'arriving' || c.stage === 'waiting') && !foodOnTheWay(state, c);
    if (stillNeedsServing) servings.set(c.order, (servings.get(c.order) ?? 0) - 1);
  }
  return [...servings].filter(([, left]) => left > 0).map(([id]) => id);
}
