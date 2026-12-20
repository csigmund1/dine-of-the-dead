import { TICK_MS } from './clock';
import { RUSH_ARRIVALS, rushLeft } from './dinnerBell';
import { DOOR_TILE, neighbor, sameTile, type Tile } from './grid';
import { ofKind, type Chair, type Table } from './items';
import { stockedCounters } from './kitchen';
import { itemAt, itemOfKindById } from './occupancy';
import { earn, gainXp, type SimEvent } from './ledger';
import { pickRandom, randomBetween } from './random';
import { RECIPES, type RecipeId } from './recipes';
import { bonus, boosted, hasPower } from './bonuses';
import type { GameState } from './state';
import { streetEnds, streetRoute, type StreetEnd } from './street';
import { faceToward, planRoute, stepPerTick, walk, type Walker } from './walking';
import { jobKeys } from './workers';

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
/** With Regulars, the tip never falls below this share of the biggest tip. */
export const REGULARS_TIP_SHARE = 0.5;
/** XP for each serving handed to a zombie. */
export const SERVE_XP = 1;
/** How long a zombie stands just inside the door before it picks its chair and walks on. */
export const DOOR_PAUSE_MS = 1_000;

/**
 * Walking in along the sidewalk and through the door (where it stands a moment and picks its chair)
 * to its chair, seated waiting for food, eating, or walking out through the door and away along the
 * sidewalk.
 */
export const CUSTOMER_STAGES = ['arriving', 'waiting', 'eating', 'leaving'] as const;

export interface Customer extends Walker {
  id: number;
  stage: (typeof CUSTOMER_STAGES)[number];
  /**
   * The chair it is heading for or sitting on. Null until it picks one, standing just inside the
   * door; until then it holds a seat only in the count (see admitCustomer).
   */
  chairId: number | null;
  /** The dish it wants, chosen from what was on the counters when it came in. */
  order: RecipeId;
  /**
   * Time spent seated without food. At PATIENCE_MS it gives up and leaves, unless a worker is
   * already bringing its food. Sets the tip.
   */
  waitedMs: number;
  /** Time spent eating. At EAT_MS it pays and leaves. */
  eatingMs: number;
  /** Time stood just inside the door. At DOOR_PAUSE_MS it picks its chair (or leaves). */
  doorMs: number;
}

/** How long a zombie waits for food in this restaurant (PATIENCE_MS with its bonuses). */
export const patienceMs = (state: GameState): number => boosted(state, 'patience', PATIENCE_MS);

/** How fast zombies walk here, in tiles per second. */
export const customerSpeed = (state: GameState): number =>
  boosted(state, 'customerSpeed', CUSTOMER_SPEED);

/** How long a zombie takes to eat here. */
const eatMs = (state: GameState): number => EAT_MS / boosted(state, 'eatSpeed', 1);

/** How many times as often as at level 1 zombies come in. */
const arrivalRate = (state: GameState): number =>
  (1 + ARRIVAL_SPEEDUP_PER_LEVEL * (state.level - 1) + bonus(state, 'arrivals')) *
  (rushLeft(state) > 0 ? RUSH_ARRIVALS : 1);

/** How much patience is left after waiting `waitedMs`: 1 (just sat down) to 0 (run out). */
function patienceLeft(state: GameState, waitedMs: number): number {
  return Math.max(0, 1 - waitedMs / patienceMs(state));
}

/**
 * What a zombie pays for one serving: the price plus a tip that shrinks the longer it waited. The
 * tip may be a fraction of a coin (see earn).
 */
export function payment(state: GameState, recipeId: RecipeId, waitedMs: number): number {
  const { price } = RECIPES[recipeId];
  const maxTip = price * (MAX_TIP_RATE + bonus(state, 'maxTip'));
  const least = hasPower(state, 'regulars') ? REGULARS_TIP_SHARE : 0;
  return price + maxTip * Math.max(least, patienceLeft(state, waitedMs));
}

/** A worker hands the zombie its food. */
export function serveCustomer(state: GameState, customer: Customer): void {
  customer.stage = 'eating';
  gainXp(state, SERVE_XP);
}

/** The chair a customer is heading for or sitting on, if it has picked one and it is still there. */
export function customerChair(state: GameState, customer: Customer): Chair | undefined {
  return customer.chairId === null ? undefined : itemOfKindById(state, customer.chairId, 'chair');
}

/** The table a customer eats at: the one its chair faces. */
export function customerTable(state: GameState, customer: Customer): Table | undefined {
  const chair = customerChair(state, customer);
  return chair && tableFaced(state, chair);
}

/**
 * A zombie about to walk `path` from `pos`: from a street end to the door, with no chair yet, when
 * it comes in (see admitCustomer); in tests, by default, from the door to a chair already picked.
 */
export function createCustomer(
  id: number,
  chairId: number | null,
  order: RecipeId,
  path: Tile[] = [],
  pos: Tile = DOOR_TILE,
): Customer {
  return {
    id,
    pos: { ...pos },
    path,
    facing: 'colPlus',
    stage: 'arriving',
    chairId,
    order,
    waitedMs: 0,
    eatingMs: 0,
    doorMs: 0,
  };
}

/**
 * Customers walk, sit, wait and leave; then a new one may come in. A zombie only comes in when
 * there is a free seat it can reach and a dish on the counters that no one else has claimed.
 */
export function updateCustomers(state: GameState, events: SimEvent[]): void {
  const step = stepPerTick(customerSpeed(state));
  for (const customer of state.customers) {
    // Only an arriving customer needs its chair: it may step onto it and follows it if moved.
    const chair = customer.stage === 'arriving' ? customerChair(state, customer) : undefined;
    walk(state, customer, step, chair?.tile);
    advance(state, customer, chair, events);
  }
  if (state.customers.some((c) => hasLeft(state, c)))
    state.customers = state.customers.filter((c) => !hasLeft(state, c));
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
      // Until it picks its chair at the door it heads for the door.
      if (customer.chairId !== null && !chair) return leave(state, customer);
      const goal = chair?.tile ?? DOOR_TILE;
      if (customer.path.length === 0 && sameTile(customer.pos, goal)) {
        if (!chair) return atTheDoor(state, customer);
        customer.stage = 'waiting';
        const table = tableFaced(state, chair);
        if (table) faceToward(customer, table.tile);
        return;
      }
      // The chair was moved (edit mode) or the way was blocked: head for where it is now.
      const end = customer.path.at(-1);
      if (end && sameTile(end, goal)) return;
      const found = planRoute(customer, (from) => streetRoute(state, from, goal, chair?.tile));
      if (!found) leave(state, customer);
      return;
    }
    case 'waiting':
      customer.waitedMs += TICK_MS;
      if (customer.waitedMs >= patienceMs(state) && !foodOnTheWay(state, customer)) {
        leave(state, customer);
      }
      return;
    case 'eating': {
      customer.eatingMs += TICK_MS;
      if (customer.eatingMs < eatMs(state)) return;
      earn(state, events, payment(state, customer.order, customer.waitedMs), customer.id);
      const table = customerTable(state, customer);
      if (table) table.dirtyPlates += 1;
      return leave(state, customer);
    }
    case 'leaving':
      // Retries each tick if furniture has walled the customer in, and goes on to the street's new
      // end if the floor grew while it walked to the old one.
      if (customer.path.length === 0 && !hasLeft(state, customer)) headOut(state, customer);
      return;
  }
}

/**
 * A zombie without a chair, standing just inside the door: it stands there DOOR_PAUSE_MS, then
 * picks a free chair at random and walks to it. If none is left (the seat it counted on was taken
 * by dirty plates or the player's edits while it walked), it turns round and leaves.
 */
function atTheDoor(state: GameState, customer: Customer): void {
  if (customer.doorMs < DOOR_PAUSE_MS) {
    customer.doorMs += TICK_MS;
    return;
  }
  const seat = pickRandom(state, seatsFromTheDoor(state));
  if (!seat) return leave(state, customer);
  customer.chairId = seat.chair.id;
  customer.path = seat.path;
}

/**
 * Whether a customer is standing just inside the door, through its pause before it picks its
 * chair (see atTheDoor).
 */
export const isPausingAtTheDoor = (customer: Customer): boolean =>
  customer.stage === 'arriving' &&
  customer.chairId === null &&
  customer.path.length === 0 &&
  sameTile(customer.pos, DOOR_TILE);

function leave(state: GameState, customer: Customer): void {
  customer.stage = 'leaving';
  headOut(state, customer);
}

/** Out through the door, then along the sidewalk to the customer's exit end. */
function headOut(state: GameState, customer: Customer): void {
  planRoute(customer, (from) => streetRoute(state, from, exitTile(state, customer)));
}

/** Odd ids leave towards the NE end, even ids towards the SW end: no extra state to save. */
const exitEnd = (customer: Pick<Customer, 'id'>): StreetEnd =>
  customer.id % 2 === 1 ? 'ne' : 'sw';

/** The end of the street a customer leaves by. */
export const exitTile = (state: GameState, customer: Pick<Customer, 'id'>): Tile =>
  streetEnds(state.floorSize)[exitEnd(customer)];

const hasLeft = (state: GameState, c: Customer): boolean =>
  c.stage === 'leaving' && c.path.length === 0 && sameTile(c.pos, exitTile(state, c));

/**
 * A zombie sets off only if a seat it could reach from the door is free for it: one more than the
 * zombies already on their way without a chair. It holds that seat only in this count; it picks
 * its chair at the door (see atTheDoor), so the restaurant is never overbooked.
 */
function admitCustomer(state: GameState): void {
  if (state.simTimeMs < state.nextArrivalMs) return;
  // Until someone can come in, check again a little later rather than every tick.
  state.nextArrivalMs = state.simTimeMs + ADMIT_RETRY_MS;
  const dishes = unclaimedDishes(state); // cheap, so checked before the route searches
  if (dishes.length === 0) return;
  if (!aSeatIsFree(state)) return;
  // It turns up at either end of the street and walks along the sidewalk and in at the door.
  const ends = streetEnds(state.floorSize);
  const start = pickRandom(state, Object.values(ends)) ?? ends.ne;
  const order = pickRandom(state, dishes);
  const path = streetRoute(state, start, DOOR_TILE);
  if (!order || !path) return;
  state.customers.push(createCustomer(state.nextCustomerId++, null, order, path, start));
  const gap = randomBetween(state, ARRIVAL_GAP_MS.min, ARRIVAL_GAP_MS.max) / arrivalRate(state);
  state.nextArrivalMs = state.simTimeMs + Math.round(gap);
}

/**
 * A seat is a chair facing a clean table (no dirty plates). It is free if no customer is coming
 * to or sitting on it.
 */
function freeSeats(state: GameState): Chair[] {
  return state.items
    .filter(ofKind('chair'))
    .filter(
      (chair) => tableFaced(state, chair)?.dirtyPlates === 0 && !isChairTaken(state, chair.id),
    );
}

/** The way from the door to a chair, or null if it can't be reached. */
const wayToSeat = (state: GameState, chair: Chair): Tile[] | null =>
  streetRoute(state, DOOR_TILE, chair.tile, chair.tile);

/** The free seats a zombie can walk to from the door, each with its way there. */
function seatsFromTheDoor(state: GameState): { chair: Chair; path: Tile[] }[] {
  return freeSeats(state)
    .map((chair) => ({ chair, path: wayToSeat(state, chair) }))
    .filter((s): s is { chair: Chair; path: Tile[] } => s.path !== null);
}

/**
 * Whether more seats reachable from the door are free than zombies on their way without a chair.
 * Counts free chairs first and searches routes only as far as it must: it runs every second while
 * zombies walk in.
 */
function aSeatIsFree(state: GameState): boolean {
  const held = state.customers.filter((c) => c.stage === 'arriving' && c.chairId === null).length;
  const free = freeSeats(state);
  if (free.length <= held) return false;
  let reachable = 0;
  for (const chair of free) if (wayToSeat(state, chair) && ++reachable > held) return true;
  return false;
}

/** Whether a zombie is heading for this chair or sitting on it (one leaving no longer counts). */
function isChairTaken(state: GameState, chairId: number): boolean {
  return state.customers.some((c) => c.chairId === chairId && c.stage !== 'leaving');
}

/** The table on the tile a chair faces, if any: the only table a zombie on that chair eats at. */
function tableFaced(state: GameState, chair: Chair): Table | undefined {
  const item = itemAt(state, neighbor(chair.tile, chair.facing));
  return item?.kind === 'table' ? item : undefined;
}

/** Whether a worker is already carrying this customer's food to it. */
function foodOnTheWay(state: GameState, customer: Customer): boolean {
  return state.workers.some(
    (w) => w.carrying && w.task && jobKeys(w.task).includes(`serve:${customer.id}`),
  );
}

/**
 * For each dish on the counters, its servings there minus the customers still coming for it or
 * waiting for it: what no one has ordered yet (0 or less when every serving is claimed). A serving
 * a worker has picked up is off the counter and no longer counted against its customer.
 */
export function spareServings(state: GameState): Map<RecipeId, number> {
  const spare = new Map<RecipeId, number>();
  for (const { dish } of stockedCounters(state)) {
    spare.set(dish.recipeId, (spare.get(dish.recipeId) ?? 0) + dish.servings);
  }
  for (const c of state.customers) {
    const stillNeedsServing =
      (c.stage === 'arriving' || c.stage === 'waiting') && !foodOnTheWay(state, c);
    if (stillNeedsServing) spare.set(c.order, (spare.get(c.order) ?? 0) - 1);
  }
  return spare;
}

/** Dishes on the counters with more servings than customers already coming for them. */
export function unclaimedDishes(state: GameState): RecipeId[] {
  return [...spareServings(state)].filter(([, left]) => left > 0).map(([id]) => id);
}
