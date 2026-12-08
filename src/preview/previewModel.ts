/** What the sprite preview page shows, worked out from the sprite index (no DOM here). */
import { findAnimation, type SpriteAnimation, type SpriteEntry } from '../game/spriteIndex';

/** One animated view: a drawn animation, or its mirror for the opposite facing. */
export interface PreviewView {
  label: string;
  frames: string[];
  fps: number;
  flip: boolean;
}

/** Rows in the order docs/art-style.md lists the animations; others follow by name. */
const ROW_ORDER = ['idle', 'fidget', 'walk', 'walk-carry', 'cook', 'place', 'wait', 'eat'];

/**
 * How long (s) a fidget's preview stands still before playing. Preview only: shorter than the
 * game's random gap (FIDGET_GAP_MS in src/game/pose.ts) so the fidget comes round quickly.
 */
export const FIDGET_PAUSE_S = 2;

export interface PreviewRow {
  /** The animation without direction, e.g. "walk". */
  base: string;
  /** Frames in the animation itself (a fidget's still pause not counted). */
  frameCount: number;
  views: PreviewView[];
}

/**
 * The game draws SE and NE and mirrors them for SW and NW (src/game/walkerView.ts), so each
 * animation is shown in all four facings in that order, unless a direction is drawn rather than
 * mirrored (furniture draws SW). A sprite without facings shows one view.
 */
const MIRRORS: Record<string, string> = { se: 'sw', ne: 'nw' };

export function previewRows(entry: SpriteEntry): PreviewRow[] {
  const rows = new Map<string, PreviewView[]>();
  const idleFrame = (direction: string | null) =>
    findAnimation(entry, 'idle', direction)?.frames[0];
  /** A fidget plays from the standing pose and back to it, so it's shown after a still pause. */
  const playFrames = (anim: SpriteAnimation): string[] => {
    const still = anim.base === 'fidget' ? idleFrame(anim.direction) : undefined;
    if (!still) return anim.frames;
    return [...Array<string>(Math.round(FIDGET_PAUSE_S * anim.fps)).fill(still), ...anim.frames];
  };
  const add = (anim: SpriteAnimation, view: PreviewView) =>
    rows.set(anim.base, [...(rows.get(anim.base) ?? []), view]);
  const order = (a: SpriteAnimation) => ['se', 'sw', 'ne', 'nw'].indexOf(a.direction ?? '');
  const sorted = [...entry.animations].sort((a, b) => order(a) - order(b));
  for (const anim of sorted) {
    if (anim.direction === null) {
      add(anim, { label: anim.base, frames: playFrames(anim), fps: anim.fps, flip: false });
      continue;
    }
    const frames = playFrames(anim);
    add(anim, { label: anim.direction.toUpperCase(), frames, fps: anim.fps, flip: false });
    const mirror = MIRRORS[anim.direction];
    // Some sprites (furniture) draw the mirrored direction too: show only the drawn one.
    if (mirror && !findAnimation(entry, anim.base, mirror)) {
      add(anim, { label: `${mirror.toUpperCase()} (mirror)`, frames, fps: anim.fps, flip: true });
    }
  }
  const counts = new Map(entry.animations.map((a) => [a.base, a.frames.length]));
  const rank = (base: string) => {
    const i = ROW_ORDER.indexOf(base);
    return i < 0 ? ROW_ORDER.length : i;
  };
  return [...rows]
    .map(([base, views]) => ({ base, frameCount: counts.get(base) ?? 0, views }))
    .sort((a, b) => rank(a.base) - rank(b.base) || a.base.localeCompare(b.base));
}

/** Which frame of an `count`-frame loop shows after `ms` at `fps`. */
export function frameAt(ms: number, fps: number, count: number): number {
  if (count <= 0) return 0;
  return Math.floor((ms / 1000) * fps) % count;
}
