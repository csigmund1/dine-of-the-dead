/**
 * Which animation a figure with real art shows (no Phaser here). The randomness of the idle fidget
 * lives in the game layer only: the sim never sees it.
 */

/** The animations a figure is drawn with (keys from docs/art-style.md). */
export type Pose = 'idle' | 'fidget' | WalkPose;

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
 * The pose for this frame: `walk` while moving; standing (`walk` null), `idle` with a `fidget`
 * (lasting `fidgetMs`) played once every few seconds. Updates the timer.
 */
export function choosePose(
  timer: FidgetTimer,
  walk: WalkPose | null,
  nowMs: number,
  fidgetMs: number,
  random: () => number,
): Pose {
  if (walk) {
    timer.nextAtMs = null;
    timer.untilMs = 0;
    return walk;
  }
  if (nowMs < timer.untilMs) return 'fidget';
  timer.nextAtMs ??= nowMs + fidgetGap(random);
  if (nowMs < timer.nextAtMs) return 'idle';
  timer.untilMs = nowMs + fidgetMs;
  timer.nextAtMs = timer.untilMs + fidgetGap(random);
  return 'fidget';
}
