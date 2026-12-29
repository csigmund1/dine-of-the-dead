import type { CustomerKind, VipKind } from './vips';

/** The ordinary zombies' looks, picked at random. A look is named after the sprite that shows it. */
export const ORDINARY_LOOKS = [
  'zombie',
  'zombie-blonde',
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

/** The VIPs' looks, by kind. Never picked at random. */
export const VIP_LOOKS = {
  glutton: 'zombie-glutton',
  'high-roller': 'zombie-high-roller',
  'sous-chef': 'zombie-sous-chef',
  'wandering-chef': 'zombie-wandering-chef',
} as const satisfies Record<VipKind, string>;

export const LOOKS = [...ORDINARY_LOOKS, ...Object.values(VIP_LOOKS)] as const;
export type Look = (typeof LOOKS)[number];

/**
 * Who a zombie is: a VIP's look goes by its kind, an ordinary zombie's by its id, hashed so that
 * looks don't simply alternate in arrival order. It follows from what is saved, so it isn't itself.
 */
export function lookOf({ id, kind }: { id: number; kind: CustomerKind }): Look {
  if (kind !== 'normal') return VIP_LOOKS[kind];
  // Fibonacci hashing: the hash's top bits pick the look, which spreads ids evenly for any count.
  const hash = Math.imul(id, 0x9e3779b1) >>> 0;
  const look = Math.floor((hash * ORDINARY_LOOKS.length) / 2 ** 32);
  return ORDINARY_LOOKS[look] ?? ORDINARY_LOOKS[0];
}
