import { TICK_MS } from './clock';
import { DOOR_TILE, sameTile, type Tile } from './grid';
import type { PlacedItem } from './items';
import { stockedCounters } from './kitchen';
import { atTile, besideTile, itemById, route } from './occupancy';
import { pickRandom, randomBetween } from './random';
import type { RecipeId } from './recipes';
import type { GameState } from './state';
import { faceToward, planRoute, stepPerTick, walk, type Walker } from './walking';

/** Zombies shamble: tiles per second. */
export const CUSTOMER_SPEED = 1;
/** How long a seated zombie waits for food before leaving without paying. */
export const PATIENCE_MS = 60_000;
/** Time from one arrival to the next is picked at random in this range. Later: shrinks with level. */
export const ARRIVAL_GAP_MS = { min: 8_000, max: 16_000 } as const;
/** When no one can come in yet (no food or seat), check again after this long. */
const ADMIT_RETRY_MS = 1_000;

/** Walking to its chair, seated and waiting for food, or walking out through the door. */
export const CUSTOMER_STAGES = ['arriving', 'waiting', 'leaving'] as const;

export interface Customer extends Walker {
  id: number;
  stage: (typeof CUSTOMER_STAGES)[number];
  /** The chair it is heading for or sitting on. */
  chairId: number;
  /** The dish it wants, chosen from what was on the counters when it came in. */
  order: RecipeId;
  /** Time spent seated without food. At PATIENCE_MS it gives up and leaves. */
  waitedMs: number;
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
  };
}

/**
 * Customers walk, sit, wait and leave; then a new one may come in. A zombie only comes in when
 * there is a free seat it can reach and a dish on the counters that no one else has claimed.
 */
export function updateCustomers(state: GameState): void {
  for (const customer of state.customers) {
    // Only an arriving customer needs its chair: it may step onto it and follows it if moved.
    const chair = customer.stage === 'arriving' ? itemById(state, customer.chairId) : undefined;
    walk(state, customer, stepPerTick(CUSTOMER_SPEED), chair?.tile);
    advance(state, customer, chair);
  }
  if (state.customers.some(hasLeft)) state.customers = state.customers.filter((c) => !hasLeft(c));
  admitCustomer(state);
}

/** `chair` is the customer's chair while it is arriving, otherwise undefined. */
function advance(state: GameState, customer: Customer, chair: PlacedItem | undefined): void {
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
      if (customer.waitedMs >= PATIENCE_MS) leave(state, customer);
      return;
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
    .filter((s): s is { chair: PlacedItem; path: Tile[] } => s.path !== null);
  const seat = pickRandom(state, seats);
  const order = seat && pickRandom(state, dishes);
  if (!seat || !order) return;
  state.customers.push(createCustomer(state.nextCustomerId++, seat.chair.id, order, seat.path));
  const gap = randomBetween(state, ARRIVAL_GAP_MS.min, ARRIVAL_GAP_MS.max);
  state.nextArrivalMs = state.simTimeMs + Math.round(gap);
}

/** A seat is a chair beside a table. It is free if no customer is coming to or sitting on it. */
function freeSeats(state: GameState): PlacedItem[] {
  return state.items.filter(
    (chair) =>
      chair.kind === 'chair' &&
      tableBeside(state, chair.tile) !== undefined &&
      !state.customers.some((c) => c.chairId === chair.id && c.stage !== 'leaving'),
  );
}

function tableBeside(state: GameState, tile: Tile): PlacedItem | undefined {
  const beside = besideTile(tile);
  return state.items.find((item) => item.kind === 'table' && beside(item.tile));
}

/** Dishes on the counters with more servings than customers already waiting for them. */
export function unclaimedDishes(state: GameState): RecipeId[] {
  const servings = new Map<RecipeId, number>();
  for (const { dish } of stockedCounters(state)) {
    if (dish) servings.set(dish.recipeId, (servings.get(dish.recipeId) ?? 0) + dish.servings);
  }
  for (const c of state.customers) {
    if (c.stage !== 'leaving') servings.set(c.order, (servings.get(c.order) ?? 0) - 1);
  }
  return [...servings].filter(([, left]) => left > 0).map(([id]) => id);
}
