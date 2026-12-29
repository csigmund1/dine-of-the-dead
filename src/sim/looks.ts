import type { VipKind } from './vips';

/** The everyday zombies. A look is named after the sprite that shows it. */
export const COMMON_LOOKS = ['zombie', 'zombie-blonde'] as const;

/** The specials: rarer, each with a favorite dish. */
export const SPECIAL_LOOKS = [
  'zombie-cop',
  'zombie-dentist',
  'zombie-pirate',
  'zombie-astronaut',
  'zombie-acrobat',
  'zombie-dj',
  'zombie-clown',
  'zombie-hazmat',
  'zombie-farmer',
  'zombie-cowboy',
  'zombie-basketball',
  'zombie-buccaneer',
] as const;
export type SpecialLook = (typeof SPECIAL_LOOKS)[number];

export const ORDINARY_LOOKS = [...COMMON_LOOKS, ...SPECIAL_LOOKS] as const;

/** The VIPs' looks, by kind. */
export const VIP_LOOKS = {
  glutton: 'zombie-glutton',
  'high-roller': 'zombie-high-roller',
  'sous-chef': 'zombie-sous-chef',
  'wandering-chef': 'zombie-wandering-chef',
} as const satisfies Record<VipKind, string>;

export const LOOKS = [...ORDINARY_LOOKS, ...Object.values(VIP_LOOKS)] as const;
export type Look = (typeof LOOKS)[number];

export const isSpecial = (look: Look): look is SpecialLook =>
  (SPECIAL_LOOKS as readonly Look[]).includes(look);

/** The share of ordinary zombies that are specials, growing evenly from level 1 to `grownAt`. */
export const SPECIAL_SHARE = { start: 0.1, end: 0.15, grownAt: 15 } as const;

export function specialShare(level: number): number {
  const { start, end, grownAt } = SPECIAL_SHARE;
  return start + (end - start) * Math.min(1, (level - 1) / (grownAt - 1));
}

/**
 * Who an ordinary zombie is, for a roll in [0, 1): the specials take an equal share each, times how
 * much each is drawn here now, and the common ones share the rest.
 */
export function lookForRoll(
  roll: number,
  level: number,
  drawOf: (look: SpecialLook) => number = () => 1,
): Look {
  const each = specialShare(level) / SPECIAL_LOOKS.length;
  let end = 0;
  for (const look of SPECIAL_LOOKS) if (roll < (end += each * drawOf(look))) return look;
  const common = Math.floor(((roll - end) / (1 - end)) * COMMON_LOOKS.length);
  return COMMON_LOOKS[common] ?? COMMON_LOOKS[0];
}
