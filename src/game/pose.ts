import { PLACE_ANIMATION, PLACE_FRAME_MS, type HandlingKind } from '../sim/workers';
import type { Point } from './iso';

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
