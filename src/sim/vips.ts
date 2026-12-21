import { isDone, stations, stockedCounters, type CookJob, type StockedCounter } from './kitchen';
import { unorderedOn } from './orders';
import { nextRandom, pickRandom, randomWhole } from './random';
import type { DishId } from './dishes';
import type { SimEvent } from './ledger';
import type { GameState } from './state';

/**
 * VIPs: rare zombies that help the player (see "VIP customers" in docs/design.md). Each zombie that
 * sets off is rolled for once; its kind is part of the customer.
 */

export const VIP_KINDS = ['glutton', 'high-roller', 'sous-chef', 'wandering-chef'] as const;
export type VipKind = (typeof VIP_KINDS)[number];

export const CUSTOMER_KINDS = ['normal', ...VIP_KINDS] as const;
export type CustomerKind = (typeof CUSTOMER_KINDS)[number];

export const isCustomerKind = (kind: string | null): kind is CustomerKind =>
  (CUSTOMER_KINDS as readonly (string | null)[]).includes(kind);

interface VipRule {
  /** The share of zombies setting off that are this VIP. */
  chance: number;
  fromLevel: number;
  /** Whether its effect would do something now (left out: it always would). */
  isUseful?: (state: GameState) => boolean;
  /** Its effect when the zombie sits down, if it has one. */
  onSeat?: (state: GameState, events: SimEvent[]) => void;
}

/** How many servings a Glutton orders, at random (see gluttonOrder). */
export const GLUTTON_SERVINGS = { min: 5, max: 20 } as const;
/** How long a Glutton takes to eat each of its plates. */
export const GLUTTON_PLATE_MS = 3_000;

/** The counters a Glutton could order from: enough servings there that no one has ordered. */
const gluttonCounters = (state: GameState): StockedCounter[] =>
  stockedCounters(state).filter((c) => unorderedOn(state, c) >= GLUTTON_SERVINGS.min);

export const VIPS: Record<VipKind, VipRule> = {
  glutton: {
    chance: 0.02,
    fromLevel: 1,
    isUseful: (state) => gluttonCounters(state).length > 0,
  },
  'high-roller': { chance: 0.02, fromLevel: 3 },
  'sous-chef': {
    chance: 0.005,
    fromLevel: 1,
    isUseful: (state) => stations(state).some(({ job }) => job && !isDone(job)),
    onSeat: sousChefCut,
  },
  'wandering-chef': { chance: 0.005, fromLevel: 4 },
};

/** The High Roller tips this many times what a normal zombie would. */
export const HIGH_ROLLER_TIP = 100;

/** How much cooking time a Sous-Chef takes off a dish when it sits down. */
export const SOUS_CHEF_CUT_MS = 2 * 60 * 60_000;

/**
 * The Sous-Chef's effect, when it sits down: 2 h off the dish cooking with the most time left (a dish
 * with less than that finishes at once). Nothing happens if no dish is cooking.
 */
function sousChefCut(state: GameState, events: SimEvent[]): void {
  let target: CookJob | undefined;
  for (const { job } of stations(state)) {
    if (job && !isDone(job) && (!target || job.remainingMs > target.remainingMs)) target = job;
  }
  if (!target) return;
  target.remainingMs = Math.max(0, target.remainingMs - SOUS_CHEF_CUT_MS);
  events.push({ kind: 'sousChefCut', recipeId: target.recipeId });
}

/** Runs the VIP's effect, if it has one, as a zombie of `kind` sits down (normal zombies have none). */
export function vipSeated(state: GameState, kind: CustomerKind, events: SimEvent[]): void {
  if (kind !== 'normal') VIPS[kind].onSeat?.(state, events);
}

/** The VIPs whose effect is built. The others come as normal zombies. */
const BUILT: ReadonlySet<VipKind> = new Set([
  'glutton',
  'high-roller',
  'sous-chef',
  'wandering-chef',
]);

/** The VIP a roll in [0, 1) lands on, if any: each takes its chance's share, in table order. */
export function vipForRoll(roll: number): VipKind | undefined {
  let end = 0;
  return VIP_KINDS.find((kind) => roll < (end += VIPS[kind].chance));
}

/** Whether this VIP's effect would do something now, whatever the level. */
const isUseful = (state: GameState, kind: VipKind): boolean => VIPS[kind].isUseful?.(state) ?? true;

/** Whether a VIP the roll landed on may come: its level is reached and it would do something. */
export const canCome = (state: GameState, kind: VipKind): boolean =>
  state.level >= VIPS[kind].fromLevel && isUseful(state, kind);

/**
 * The kind of a zombie setting off now: one roll. A VIP that can't come is a normal zombie instead.
 * `forced` (dev mode) comes whatever the roll and the level, but only if it would do something.
 */
export function rollKind(state: GameState, forced: CustomerKind | null = null): CustomerKind {
  const landed = vipForRoll(nextRandom(state)) ?? 'normal'; // rolled even if forced
  const kind = forced ?? landed;
  if (kind === 'normal' || !BUILT.has(kind)) return 'normal';
  const comes = forced ? isUseful(state, kind) : canCome(state, kind);
  return comes ? kind : 'normal';
}

/** What a zombie orders: one dish, and how many servings of it. */
export interface Order {
  order: DishId;
  servings: number;
}

/**
 * A Glutton's order: a random number of servings of the dish on a random counter with enough, but
 * no more than that counter holds that no one has ordered. Undefined if no counter has enough.
 */
export function gluttonOrder(state: GameState): Order | undefined {
  const counter = pickRandom(state, gluttonCounters(state));
  if (!counter) return undefined;
  const wanted = randomWhole(state, GLUTTON_SERVINGS.min, GLUTTON_SERVINGS.max);
  return {
    order: counter.dish.recipeId,
    servings: Math.min(wanted, unorderedOn(state, counter)),
  };
}
