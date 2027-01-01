import { countGuest } from './challenges';
import { countQuestServed } from './quests';
import { TICK_MS } from './clock';
import { RUSH_ARRIVALS, rushLeft } from './dinnerBell';
import { DOOR_TILE, sameTile, type Tile } from './grid';
import { countFed, countVisit } from './guests';
import { ofKind, type Chair, type Table } from './items';
import { itemOfKindById } from './occupancy';
import { FAVORITE_PAY, FAVORITES, hasFavorite } from './favorites';
import { favoriteDraw, servingPrice } from './hats';
import { frenzyArrivals, frenzyServed, frenzySpecials, frenzyTips, frenzyWalkout } from './frenzy';
import { earn, gainXp, type Bill, type SimEvent } from './ledger';
import { countServed } from './stats';
import { helpUnasked } from './offers';
import { foodOnTheWay, unclaimedDishes } from './orders';
import { COMMON_LOOKS, isSpecial, lookForRoll, VIP_LOOKS, type Look } from './looks';
import { nextRandom, pickRandom, randomBetween } from './random';
import type { DishId } from './dishes';
import { bonus, boosted, hasPower } from './bonuses';
import { aSeatIsFree, seatsFromTheDoor, tableFaced } from './seating';
import type { GameState } from './state';
import { streetEnds, streetRoute, type StreetEnd } from './street';
import {
  GLUTTON_PLATE_MS,
  gluttonOrder,
  HIGH_ROLLER_TIP,
  rollKind,
  type CustomerKind,
} from './vips';
import { faceToward, planRoute, stepPerTick, walk, type Walker } from './walking';
import {
  CHEF_COUNTER_WAIT_MS,
  chefPot,
  placePot,
  sendAwayCheck,
  type Pot,
  type SendAwayResult,
} from './wanderingChef';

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
/** How long a served zombie takes to eat (a Glutton: GLUTTON_PLATE_MS a plate) before paying and leaving. */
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
export const CUSTOMER_STAGES = [
  'arriving',
  'waiting',
  'eating',
  // A Wandering Chef that has paid, still seated, until a counter frees up for its pot.
  'awaitingCounter',
  'leaving',
] as const;

export interface Customer extends Walker {
  id: number;
  /** An ordinary zombie, or which VIP it is. */
  kind: CustomerKind;
  /** Who it is: a VIP goes by its kind, an ordinary zombie is rolled for (see looks.ts). */
  look: Look;
  stage: (typeof CUSTOMER_STAGES)[number];
  /**
   * The chair it is heading for or sitting on. Null until it picks one, standing just inside the
   * door; until then it holds a seat only in the count (see admitCustomer).
   */
  chairId: number | null;
  /** The dish it wants, chosen from what was on the counters when it came in. */
  order: DishId;
  /** How many servings of it: 1, or more for a Glutton. */
  servings: number;
  /**
   * Time spent seated without food. At PATIENCE_MS it gives up and leaves, unless a worker is
   * already bringing its food. Sets the tip.
   */
  waitedMs: number;
  /** Time spent eating. Once all its servings are eaten (see eatMs) it pays and leaves. */
  eatingMs: number;
  /** Time stood just inside the door. At DOOR_PAUSE_MS it picks its chair (or leaves). */
  doorMs: number;
  /** A Wandering Chef's pot until it is on a counter (see wanderingChef.ts); null for others. */
  pot: Pot | null;
  /** Time spent in 'awaitingCounter' waiting for a counter for the pot. */
  potWaitMs: number;
  /** A VIP that can still be told what to do (see offers.ts). */
  offers: boolean;
}

/** How long a zombie waits for food in this restaurant (PATIENCE_MS with its bonuses). */
export const patienceMs = (state: GameState): number => boosted(state, 'patience', PATIENCE_MS);

/** How fast zombies walk here, in tiles per second. */
export const customerSpeed = (state: GameState): number =>
  boosted(state, 'customerSpeed', CUSTOMER_SPEED);

/** How long this zombie takes to eat all it ordered here. */
const eatMs = (state: GameState, { kind, servings }: Customer): number =>
  (kind === 'glutton' ? servings * GLUTTON_PLATE_MS : EAT_MS) / boosted(state, 'eatSpeed', 1);

/** How many servings an eating zombie still has in front of it (a Glutton's go one by one). */
export function servingsLeft(state: GameState, customer: Customer): number {
  const eaten = Math.floor((customer.eatingMs * customer.servings) / eatMs(state, customer));
  return Math.max(1, customer.servings - eaten);
}

/** How many times as often as at level 1 zombies come in, outside a rush. */
const usualArrivalRate = (state: GameState): number =>
  1 + ARRIVAL_SPEEDUP_PER_LEVEL * (state.level - 1) + bonus(state, 'arrivals');

/** The same now: a bell's rush in a frenzy brings no more than the larger of the two. */
const arrivalRate = (state: GameState): number =>
  usualArrivalRate(state) *
  Math.max(rushLeft(state) > 0 ? RUSH_ARRIVALS : 1, frenzyArrivals(state));

/** Zombies a minute that one seat can take, from measuring the presets. */
const SERVED_PER_SEAT = 1.2;

/** About how many zombies a minute this diner serves with food out and staff to spare. */
export function servedPerMinute(state: GameState): number {
  const meanGapMs = (ARRIVAL_GAP_MS.min + ARRIVAL_GAP_MS.max) / 2;
  const come = (usualArrivalRate(state) * 60_000) / meanGapMs;
  return Math.min(come, Math.max(1, state.items.filter(ofKind('chair')).length) * SERVED_PER_SEAT);
}

/** How much patience is left after waiting `waitedMs`: 1 (just sat down) to 0 (run out). */
function patienceLeft(state: GameState, waitedMs: number): number {
  return Math.max(0, 1 - waitedMs / patienceMs(state));
}

/**
 * What a zombie pays: for each serving, the price plus a tip that shrinks the longer it waited, and
 * is HIGH_ROLLER_TIP times as big from a High Roller. A special pays double for its favorite. The tip may be a fraction of a coin (see earn).
 */
export function billOf(
  state: GameState,
  customer: Pick<Customer, 'kind' | 'look' | 'order' | 'servings' | 'waitedMs'>,
): Bill {
  const { kind, order, servings, waitedMs } = customer;
  const price = servingPrice(state, order) * (hasFavorite(customer) ? FAVORITE_PAY : 1);
  const maxTip = price * (MAX_TIP_RATE + bonus(state, 'maxTip'));
  const least = hasPower(state, 'regulars') ? REGULARS_TIP_SHARE : 0;
  const tip = maxTip * Math.max(least, patienceLeft(state, waitedMs)) * frenzyTips(state);
  return {
    price: servings * price,
    tip: servings * tip * (kind === 'high-roller' ? HIGH_ROLLER_TIP : 1),
  };
}

/** A worker hands the zombie its food. */
export function serveCustomer(state: GameState, customer: Customer): void {
  customer.stage = 'eating';
  gainXp(state, SERVE_XP * customer.servings);
  countServed(state, customer);
  countFed(state, customer.look);
  countGuest(state, customer);
  countQuestServed(state, customer);
  frenzyServed(state, customer);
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
export function createCustomer({
  id,
  chairId,
  order,
  servings = 1,
  kind = 'normal',
  look = kind === 'normal' ? COMMON_LOOKS[0] : VIP_LOOKS[kind],
  path = [],
  pos = DOOR_TILE,
  pot = null,
}: Pick<Customer, 'id' | 'chairId' | 'order'> &
  Partial<Pick<Customer, 'servings' | 'kind' | 'look' | 'path' | 'pos' | 'pot'>>): Customer {
  return {
    id,
    kind,
    look,
    pos: { ...pos },
    path,
    facing: 'colPlus',
    stage: 'arriving',
    chairId,
    order,
    servings,
    waitedMs: 0,
    eatingMs: 0,
    doorMs: 0,
    pot,
    potWaitMs: 0,
    offers: kind === 'glutton' || kind === 'sous-chef',
  };
}

/**
 * Customers walk, sit, wait and leave; then a new one may come in. A zombie only comes in when
 * there is a free seat it can reach and a dish on the counters that no one else has claimed.
 * `forcedKind`: see rollKind.
 */
export function updateCustomers(
  state: GameState,
  events: SimEvent[],
  forcedKind: CustomerKind | null = null,
): void {
  const step = stepPerTick(customerSpeed(state));
  for (const customer of state.customers) {
    // Only an arriving customer needs its chair: it may step onto it and follows it if moved.
    const chair = customer.stage === 'arriving' ? customerChair(state, customer) : undefined;
    walk(state, customer, step, chair?.tile);
    advance(state, customer, chair, events);
    // A Wandering Chef's pot goes on a free counter as soon as one frees up, once it is seated.
    if (customer.pot && isSeated(customer) && placePot(state, customer.pot)) customer.pot = null;
  }
  if (state.customers.some((c) => hasLeft(state, c)))
    state.customers = state.customers.filter((c) => !hasLeft(state, c));
  admitCustomer(state, forcedKind);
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
        if (!chair) return atTheDoor(state, customer, events);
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
      // A Chef holding its pot waits for a counter instead: it can't order food it hasn't got.
      if (
        customer.waitedMs >= patienceMs(state) &&
        !foodOnTheWay(state, customer) &&
        !customer.pot
      ) {
        frenzyWalkout(state);
        helpUnasked(state, events, customer);
        leave(state, customer);
      }
      return;
    case 'eating': {
      customer.eatingMs += TICK_MS;
      if (customer.eatingMs < eatMs(state, customer)) return;
      earn(state, events, billOf(state, customer), customer.id);
      helpUnasked(state, events, customer);
      const table = customerTable(state, customer);
      if (table) table.dirtyPlates += customer.servings;
      // A Chef still holding its pot stays seated for a counter to free up (CHEF_COUNTER_WAIT_MS).
      if (customer.pot) {
        customer.stage = 'awaitingCounter';
        return;
      }
      return leave(state, customer);
    }
    case 'awaitingCounter':
      customer.potWaitMs += TICK_MS;
      if (!customer.pot || customer.potWaitMs >= CHEF_COUNTER_WAIT_MS) leave(state, customer);
      return;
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
function atTheDoor(state: GameState, customer: Customer, events: SimEvent[]): void {
  if (customer.doorMs === 0) countVisit(state, events, customer);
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

/** Whether a customer is sitting at its table (its pot may go on a counter then). */
const isSeated = (customer: Customer): boolean =>
  customer.stage === 'waiting' ||
  customer.stage === 'eating' ||
  customer.stage === 'awaitingCounter';

/**
 * Sends a Wandering Chef away early, taking its pot if it has not been put on a counter. Returns
 * why not, if it can't be (see sendAwayCheck).
 */
export function sendAway(state: GameState, customerId: number): SendAwayResult {
  const check = sendAwayCheck(state, customerId);
  if (check.result !== 'ok') return check.result;
  check.customer.pot = null;
  leave(state, check.customer);
  return 'ok';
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
function admitCustomer(state: GameState, forcedKind: CustomerKind | null): void {
  if (state.simTimeMs < state.nextArrivalMs) return;
  // Until someone can come in, check again a little later rather than every tick.
  state.nextArrivalMs = state.simTimeMs + ADMIT_RETRY_MS;
  const dishes = unclaimedDishes(state); // cheap, so checked before the route searches
  if (dishes.length === 0) return;
  if (!aSeatIsFree(state)) return;
  // It turns up at either end of the street and walks along the sidewalk and in at the door.
  const ends = streetEnds(state.floorSize);
  const start = pickRandom(state, Object.values(ends)) ?? ends.ne;
  const dish = pickRandom(state, dishes);
  const path = streetRoute(state, start, DOOR_TILE);
  if (!dish || !path) return;
  const kind = rollKind(state, forcedKind);
  const isOut = (look: Look): boolean => dishes.includes(FAVORITES[look]);
  const drawOf = (look: Look): number =>
    (isOut(look) ? favoriteDraw(state, look) : 1) * frenzySpecials(state);
  const ordinary = lookForRoll(nextRandom(state), state.level, drawOf); // rolled even for a VIP
  const look = kind === 'normal' ? ordinary : VIP_LOOKS[kind];
  const wants = isSpecial(look) && isOut(look) ? FAVORITES[look] : dish;
  const order = (kind === 'glutton' && gluttonOrder(state)) || { order: wants, servings: 1 };
  const pot = kind === 'wandering-chef' ? chefPot(state) : undefined;
  const id = state.nextCustomerId++;
  state.customers.push(
    createCustomer({ id, chairId: null, ...order, kind, look, path, pos: start, pot: pot ?? null }),
  );
  const gap = randomBetween(state, ARRIVAL_GAP_MS.min, ARRIVAL_GAP_MS.max) / arrivalRate(state);
  state.nextArrivalMs = state.simTimeMs + Math.round(gap);
}
