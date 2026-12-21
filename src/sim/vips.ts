import { isDone, stations, stockedCounters } from './kitchen';
import { unorderedOn } from './orders';
import { nextRandom } from './random';
import type { GameState } from './state';

/**
 * VIPs: rare zombies that help the player (see "VIP customers" in docs/design.md). Each zombie that
 * sets off is rolled for once; its kind is part of the customer.
 */

export const VIP_KINDS = ['glutton', 'high-roller', 'sous-chef', 'wandering-chef'] as const;
export type VipKind = (typeof VIP_KINDS)[number];

export const CUSTOMER_KINDS = ['normal', ...VIP_KINDS] as const;
export type CustomerKind = (typeof CUSTOMER_KINDS)[number];

export const isVipKind = (kind: string | null): kind is VipKind =>
  (VIP_KINDS as readonly (string | null)[]).includes(kind);

interface VipRule {
  /** The share of zombies setting off that are this VIP. */
  chance: number;
  fromLevel: number;
  /** Whether its effect would do something now (left out: it always would). */
  isUseful?: (state: GameState) => boolean;
}

/** A Glutton comes only if some counter has at least this many servings no one has ordered. */
export const GLUTTON_MIN_SERVINGS = 5;

export const VIPS: Record<VipKind, VipRule> = {
  glutton: {
    chance: 0.02,
    fromLevel: 1,
    isUseful: (state) =>
      stockedCounters(state).some((c) => unorderedOn(state, c) >= GLUTTON_MIN_SERVINGS),
  },
  'high-roller': { chance: 0.02, fromLevel: 3 },
  'sous-chef': {
    chance: 0.005,
    fromLevel: 1,
    isUseful: (state) => stations(state).some(({ job }) => job && !isDone(job)),
  },
  'wandering-chef': { chance: 0.005, fromLevel: 4 },
};

/** The High Roller tips this many times what a normal zombie would. */
export const HIGH_ROLLER_TIP = 100;

/** The VIPs whose effect is built. The others come as normal zombies until V5, V6 and V8. */
const BUILT: ReadonlySet<VipKind> = new Set(['high-roller']);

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
export function rollKind(state: GameState, forced: VipKind | null = null): CustomerKind {
  const landed = vipForRoll(nextRandom(state)); // rolled even if forced: one call per zombie
  const vip = forced ?? landed;
  if (!vip || !BUILT.has(vip)) return 'normal';
  const comes = forced ? isUseful(state, forced) : canCome(state, vip);
  return comes ? vip : 'normal';
}
