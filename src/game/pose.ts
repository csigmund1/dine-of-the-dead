import type { Customer } from '../sim/customers';
import { PLACE_ANIMATION, PLACE_FRAME_MS, type HandlingKind } from '../sim/workers';
import type { Direction } from '../sim/grid';
import type { Point } from './iso';
import { pointFacing, type FigureView } from './walkerView';
import type { CustomerKind, VipKind } from '../sim/vips';

/**
 * Which animation a figure with real art shows (no Phaser here). The randomness of the idle fidget
 * lives in the game layer only: the sim never sees it.
 */

/**
 * The animations a figure is drawn with (keys from docs/art-style.md). A worker handling a load
 * shows a frame of `place` instead (see placeFrame).
 */
export type Pose = 'idle' | 'fidget' | 'stand-carry' | WalkPose;

/** How a moving figure walks: `walk-carry` holds the hands in front for a pot, bowl or plates. */
export type WalkPose = 'walk' | 'walk-carry';

/** How long (ms) a figure stands still between fidgets: random within this range. */
export const FIDGET_GAP_MS = { min: 3000, max: 8000 } as const;

/** When a standing figure next fidgets, and until when its current fidget plays. */
export interface FidgetTimer {
  /** Null while walking: the wait starts again when the figure stops. */
  nextAtMs: number | null;
  /** End of the fidget playing now (or of the last one). */
  untilMs: number;
}

export const newFidgetTimer = (): FidgetTimer => ({ nextAtMs: null, untilMs: 0 });

/** A random wait between fidgets; `random` returns [0, 1) like Math.random. */
export function fidgetGap(random: () => number): number {
  return FIDGET_GAP_MS.min + random() * (FIDGET_GAP_MS.max - FIDGET_GAP_MS.min);
}

/**
 * The pose for this frame: a walk while moving (`walk-carry` when carrying); standing,
 * `stand-carry` while carrying, otherwise `idle` with a `fidget` (lasting `fidgetMs`) played once
 * every few seconds. Updates the timer.
 */
export function choosePose(
  timer: FidgetTimer,
  moving: boolean,
  carrying: boolean,
  nowMs: number,
  fidgetMs: number,
  random: () => number,
): Pose {
  if (moving || carrying) {
    timer.nextAtMs = null;
    timer.untilMs = 0;
    if (!moving) return 'stand-carry';
    return carrying ? 'walk-carry' : 'walk';
  }
  if (nowMs < timer.untilMs) return 'fidget';
  timer.nextAtMs ??= nowMs + fidgetGap(random);
  if (nowMs < timer.nextAtMs) return 'idle';
  timer.untilMs = nowMs + fidgetMs;
  timer.nextAtMs = timer.untilMs + fidgetGap(random);
  return 'fidget';
}

/** The ordinary zombies' looks, picked at random: one packed sprite each, all with the same poses. */
export const CUSTOMER_SPRITES = [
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
export const VIP_SPRITES = {
  glutton: 'zombie-glutton',
  'high-roller': 'zombie-high-roller',
  'sous-chef': 'zombie-sous-chef',
  'wandering-chef': 'zombie-wandering-chef',
} as const satisfies Partial<Record<VipKind, string>>;

/** Every sprite a zombie can be drawn with. */
export const ZOMBIE_SPRITES = [...CUSTOMER_SPRITES, ...Object.values(VIP_SPRITES)] as const;
export type ZombieSprite = (typeof ZOMBIE_SPRITES)[number];

export const isZombieSprite = (name: string | null): name is ZombieSprite =>
  (ZOMBIE_SPRITES as readonly (string | null)[]).includes(name);

/**
 * A zombie's look (its sprite): a VIP's goes by its kind, an ordinary zombie's by its id, hashed so
 * that looks don't simply alternate in arrival order. The sim knows the kind, never the look.
 */
export function customerSprite({ id, kind }: Pick<Customer, 'id' | 'kind'>): ZombieSprite {
  const vip = (VIP_SPRITES as Partial<Record<CustomerKind, ZombieSprite>>)[kind];
  if (vip) return vip;
  // Fibonacci hashing: the hash's top bits pick the look, which spreads ids evenly for any count.
  const hash = Math.imul(id, 0x9e3779b1) >>> 0;
  const look = Math.floor((hash * CUSTOMER_SPRITES.length) / 2 ** 32);
  return CUSTOMER_SPRITES[look] ?? CUSTOMER_SPRITES[0];
}

/**
 * The top centre of each look's head in its `sit` pose (first frame), per drawn view, in px from the
 * sprite's anchor. Measured on art/final/<look>/sit-<view>-0.png (pose.test.ts measures it again and
 * fails if the art changes). The middle of a head's top 10 rows, as drawn unmirrored.
 */
export const SEATED_HEAD_TOP: Record<ZombieSprite, Record<FigureView, Point>> = {
  zombie: { se: { x: 0.5, y: -44 }, ne: { x: 1.5, y: -44 } },
  'zombie-blonde': { se: { x: 2, y: -43 }, ne: { x: 2.5, y: -43 } },
  'zombie-cop': { se: { x: 0.5, y: -45 }, ne: { x: 0.5, y: -45 } },
  'zombie-dentist': { se: { x: 1, y: -44 }, ne: { x: -0.5, y: -44 } },
  'zombie-pirate': { se: { x: 0.5, y: -43 }, ne: { x: -0.5, y: -45 } },
  'zombie-astronaut': { se: { x: 0, y: -42 }, ne: { x: -0.5, y: -41 } },
  'zombie-acrobat': { se: { x: 0, y: -43 }, ne: { x: -1, y: -41 } },
  'zombie-dj': { se: { x: 0.5, y: -47 }, ne: { x: 0, y: -46 } },
  'zombie-clown': { se: { x: -0.5, y: -45 }, ne: { x: -1, y: -45 } },
  'zombie-hazmat': { se: { x: 1, y: -45 }, ne: { x: -0.5, y: -43 } },
  'zombie-farmer': { se: { x: -1, y: -44 }, ne: { x: -2, y: -44 } },
  'zombie-cowboy': { se: { x: -2, y: -45 }, ne: { x: -1.5, y: -45 } },
  'zombie-basketball': { se: { x: 0, y: -44 }, ne: { x: -1, y: -43 } },
  'zombie-buccaneer': { se: { x: -0.5, y: -43 }, ne: { x: -1, y: -42 } },
  'zombie-glutton': { se: { x: 0, y: -47 }, ne: { x: -2, y: -46 } },
  'zombie-high-roller': { se: { x: 0.5, y: -45 }, ne: { x: 0, y: -45 } },
  'zombie-sous-chef': { se: { x: -0.5, y: -44 }, ne: { x: 1.5, y: -42 } },
  'zombie-wandering-chef': { se: { x: -1, y: -51 }, ne: { x: -0.5, y: -51 } },
};

/**
 * Where the top centre of a seated zombie's head is drawn, in px from its feet. A mirrored view
 * flips about the frame's centre, which is where every zombie's anchor is, so x just changes sign.
 */
export function seatedHeadTop(look: ZombieSprite, facing: Direction): Point {
  return pointFacing(SEATED_HEAD_TOP[look], facing);
}

/** The zombie's animations (keys from docs/art-style.md): `sit` and `eat` are seated. */
export const CUSTOMER_POSES = ['idle', 'walk', 'sit', 'eat'] as const;
export type CustomerPose = (typeof CUSTOMER_POSES)[number];

/** How a zombie is drawn: its pose, and whether that animation is held on its current frame. */
export interface CustomerLook {
  pose: CustomerPose;
  /** Hold the frame showing (no advancing); playing again resumes from it. */
  held: boolean;
}

/**
 * A zombie walks while it moves; in its chair it sits waiting, then eats (looped) until it pays;
 * otherwise (held up on its way, or getting up to leave) it stands. Pausing just inside the door
 * (`atTheDoor`), it keeps the walk frame it stopped on.
 */
export function customerPose(
  stage: Customer['stage'],
  moving: boolean,
  atTheDoor = false,
): CustomerLook {
  if (moving) return { pose: 'walk', held: false };
  if (atTheDoor) return { pose: 'walk', held: true };
  if (stage === 'waiting') return { pose: 'sit', held: false };
  if (stage === 'eating') return { pose: 'eat', held: false };
  return { pose: 'idle', held: false };
}

/**
 * The frame of `place` (0 to 6) a worker shows `ms` into handling a load: a drop-off plays it
 * forwards, from holding the load to standing empty-handed; a pick-up plays it backwards.
 */
export function placeFrame(kind: HandlingKind, ms: number): number {
  const last = PLACE_ANIMATION.frames - 1;
  const played = Math.min(last, Math.max(0, Math.floor(ms / PLACE_FRAME_MS)));
  return kind === 'dropoff' ? played : last - played;
}

/**
 * Where a worker holds its load (the load's bottom centre), from its feet in world px, as drawn
 * facing right: mirror x for a mirrored figure. Walking or standing with it, the hands are in
 * front of the belly, 16 px up (walk-carry and stand-carry, 16–19 px).
 */
export const CARRY_HANDS: Point = { x: 0, y: -16 };

/**
 * The hands in the frames of `place` that hold the load, 0 to its hands-down frame: measured from
 * the SE frames, lower as the load goes down. The NE view (hands hidden) uses the same.
 */
export const PLACE_HANDS: readonly Point[] = [CARRY_HANDS, { x: 0, y: -12 }, { x: 1, y: -9 }];

/** Where the hands hold the load in a frame of `place` (past the hands-down frame: as there). */
export const placeHands = (frame: number): Point =>
  PLACE_HANDS[Math.min(frame, PLACE_HANDS.length - 1)] ?? CARRY_HANDS;
