import { countFrenzy, countFrenzyTime } from './challenges';
import { TICK_MS } from './clock';
import type { Customer } from './customers';
import { dishInfo } from './dishes';
import { hasFavorite } from './favorites';
import { HAT_POINTS, hatsOf } from './hats';
import { gainCoins, gainXp } from './ledger';
import { isSpecial } from './looks';
import { countQuestMoment } from './quests';
import { nextRandom, pickRandom } from './random';
import type { GameState } from './state';

/**
 * The frenzy meter and the bubbles that fill it (see "Frenzy and bubbles" in docs/design.md). It
 * drains all the time; when it is full a frenzy starts by itself and burns it down to nothing.
 */

export const BUBBLE_KINDS = ['coin', 'xp', 'frenzy'] as const;
export type BubbleKind = (typeof BUBBLE_KINDS)[number];

/** A bubble over a zombie's head, to pop before it fades. */
export interface Bubble {
  id: number;
  customerId: number;
  kind: BubbleKind;
  ageMs: number;
}

export interface Frenzy {
  /** Points in the meter. Pops early in a frenzy may lift it over `full`, so that none are wasted. */
  meter: number;
  /** The points that fill it: it grows with the diner (see fullMeter). */
  full: number;
  /** Whether a frenzy is on: the meter then burns down to zero. */
  isOn: boolean;
  /** How long this frenzy has lasted, or the last one did. */
  lastedMs: number;
  /** Bubbles popped in this frenzy, or in the last one. */
  pops: number;
  /** Bubbles popped in a row in this frenzy, or in the last one: one that fades ends the row. */
  combo: number;
  bubbles: Bubble[];
  nextBubbleId: number;
}

/** Points for the meter. */
export const SERVED_POINTS = 1;
/** For a special or a VIP, and for a special given its favorite. */
export const SPECIAL_POINTS = 3;
export const FAVORITE_POINTS = 5;
export const WALKOUT_POINTS = -5;
export const POP_POINTS: Record<BubbleKind, number> = { coin: 8, xp: 8, frenzy: 14 };

/** The meter holds as many points as the diner serves zombies in this many minutes. */
export const FULL_MINUTES = 4;
/** Where the second and third tiers begin, as shares of the full meter. */
export const TIER_STARTS = [1 / 3, 2 / 3] as const;
/** What drains, as a share of what serving brings in: staff alone stall as the second tier begins. */
export const DRAIN = { low: 0.5, high: 1.2 } as const;
/** How many times as big tips are in each tier, and in a frenzy. */
export const TIER_TIPS = [1, 1.1, 1.25] as const;
export const FRENZY_TIPS = 2;

/** How long a frenzy lasts if nothing is popped. */
export const FRENZY_MS = 60_000;
export const FRENZY_ARRIVALS = 3;
/** Specials are this many times as large a share of the zombies that come in a frenzy. */
export const FRENZY_SPECIALS = 2;
/** The first pop of a frenzy gives back this share of the meter, each one after it a little less. */
export const POP_PUSH = { first: 0.15, next: 0.9 } as const;

/** The share of zombies that get a bubble as they start to eat. */
export const BUBBLE_CHANCE = 0.1;
export const FRENZY_BUBBLE_CHANCE = 0.5;
/** A bubble fades after this long, or when its zombie has finished eating. */
export const BUBBLE_MS = 8_000;
/** What a coin bubble gives, as a share of the price of the zombie's dish (a whole coin at least). */
export const COIN_BUBBLE_SHARE = 0.2;
export const XP_BUBBLE = 1;

export const newFrenzy = (): Frenzy => ({
  meter: 0,
  full: 1,
  isOn: false,
  lastedMs: 0,
  pops: 0,
  combo: 0,
  bubbles: [],
  nextBubbleId: 1,
});

/** 0, 1 or 2: the meter's tier outside a frenzy. */
export const tierOf = ({ meter, full }: Frenzy): 0 | 1 | 2 => {
  const share = meter / full;
  if (share < TIER_STARTS[0]) return 0;
  return share < TIER_STARTS[1] ? 1 : 2;
};

/** How many times as big tips are now. */
export function frenzyTips({ frenzy }: GameState): number {
  return frenzy.isOn ? FRENZY_TIPS : TIER_TIPS[tierOf(frenzy)];
}

/** How many times as often zombies come now. */
export const frenzyArrivals = ({ frenzy }: GameState): number =>
  frenzy.isOn ? FRENZY_ARRIVALS : 1;

/** How many times as many of them are specials now. */
export const frenzySpecials = ({ frenzy }: GameState): number =>
  frenzy.isOn ? FRENZY_SPECIALS : 1;

/** Fills the meter (or knocks it down); a frenzy only burns down, whatever is served. */
function addPoints(frenzy: Frenzy, points: number): void {
  if (!frenzy.isOn) frenzy.meter = Math.max(0, frenzy.meter + points);
}

/** What serving a zombie puts in the meter; a dish with a golden hat counts more. */
function pointsFor(state: GameState, customer: Customer): number {
  const { kind, look, order } = customer;
  const times = hatsOf(state, order) >= 3 ? HAT_POINTS : 1;
  if (hasFavorite(customer)) return times * FAVORITE_POINTS;
  return times * (kind !== 'normal' || isSpecial(look) ? SPECIAL_POINTS : SERVED_POINTS);
}

/** A zombie was handed its food: it fills the meter, and may get a bubble. */
export function frenzyServed(state: GameState, customer: Customer): void {
  const { frenzy } = state;
  addPoints(frenzy, pointsFor(state, customer));
  if (nextRandom(state) >= (frenzy.isOn ? FRENZY_BUBBLE_CHANCE : BUBBLE_CHANCE)) return;
  const kind = pickRandom(state, BUBBLE_KINDS) ?? 'coin';
  frenzy.bubbles.push({ id: frenzy.nextBubbleId++, customerId: customer.id, kind, ageMs: 0 });
}

/** A zombie gave up waiting for its food. */
export function frenzyWalkout({ frenzy }: GameState): void {
  addPoints(frenzy, WALKOUT_POINTS);
}

/** One tick. `servedPerMinute` is what this diner serves when all goes well. */
export function updateFrenzy(state: GameState, servedPerMinute: number): void {
  const { frenzy } = state;
  frenzy.full = servedPerMinute * FULL_MINUTES;
  if (frenzy.isOn) {
    frenzy.lastedMs += TICK_MS;
    countFrenzyTime(state, frenzy.lastedMs);
    frenzy.meter -= (frenzy.full * TICK_MS) / FRENZY_MS;
    if (frenzy.meter <= 0) {
      frenzy.meter = 0;
      frenzy.isOn = false;
    }
  } else if (frenzy.meter >= frenzy.full) {
    start(state, frenzy);
  } else {
    const drain = tierOf(frenzy) === 0 ? DRAIN.low : DRAIN.high;
    addPoints(frenzy, (-drain * servedPerMinute * TICK_MS) / 60_000);
  }
  ageBubbles(state, frenzy);
}

function start(state: GameState, frenzy: Frenzy): void {
  frenzy.meter = frenzy.full;
  frenzy.isOn = true;
  frenzy.pops = 0;
  frenzy.lastedMs = 0;
  countFrenzy(state);
  countQuestMoment(state, 'frenzies');
  frenzy.combo = 0;
  state.nextArrivalMs = Math.min(state.nextArrivalMs, state.simTimeMs);
}

function ageBubbles(state: GameState, frenzy: Frenzy): void {
  const isEating = (id: number) =>
    state.customers.some((customer) => customer.id === id && customer.stage === 'eating');
  frenzy.bubbles = frenzy.bubbles.filter((bubble) => {
    bubble.ageMs += TICK_MS;
    if (bubble.ageMs < BUBBLE_MS && isEating(bubble.customerId)) return true;
    frenzy.combo = 0;
    return false;
  });
}

/** What popping a bubble gave. */
export interface Popped {
  bubble: Bubble;
  coins: number;
  xp: number;
}

/** The player pops a bubble. Null if it has faded. */
export function popBubble(state: GameState, bubbleId: number): Popped | null {
  const { frenzy } = state;
  const bubble = frenzy.bubbles.find(({ id }) => id === bubbleId);
  const customer = state.customers.find(({ id }) => id === bubble?.customerId);
  if (!bubble || !customer) return null;
  frenzy.bubbles = frenzy.bubbles.filter((b) => b !== bubble);

  if (frenzy.isOn) {
    const push = POP_PUSH.first * POP_PUSH.next ** frenzy.pops;
    frenzy.meter += frenzy.full * push;
    frenzy.pops++;
    frenzy.combo++;
  } else {
    addPoints(frenzy, POP_POINTS[bubble.kind]);
  }

  countQuestMoment(state, 'bubbles');
  const { price } = dishInfo(customer.order);
  const coins = bubble.kind === 'coin' ? Math.ceil(price * COIN_BUBBLE_SHARE) : 0;
  const xp = bubble.kind === 'xp' ? XP_BUBBLE : 0;
  gainCoins(state, coins);
  gainXp(state, xp);
  return { bubble, coins, xp };
}

/** Dev mode only: the next tick starts a frenzy. */
export function fillMeter({ frenzy }: GameState): void {
  if (!frenzy.isOn) frenzy.meter = frenzy.full;
}
