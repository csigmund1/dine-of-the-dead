/** What the sprite preview page shows, worked out from the sprite index (no DOM here). */
import type { SpriteAnimation, SpriteEntry } from '../game/spriteIndex';

/** One animated view: a drawn animation, or its mirror for the opposite facing. */
export interface PreviewView {
  label: string;
  frames: string[];
  flip: boolean;
}

export interface PreviewRow {
  /** The animation without direction, e.g. "walk". */
  base: string;
  views: PreviewView[];
}

/**
 * The game draws SE and NE and mirrors them for SW and NW (src/game/walkerView.ts), so each
 * animation is shown in all four facings in that order. A sprite without facings shows one view.
 */
const MIRRORS: Record<string, string> = { se: 'sw', ne: 'nw' };

export function previewRows(entry: SpriteEntry): PreviewRow[] {
  const rows = new Map<string, PreviewView[]>();
  const add = (anim: SpriteAnimation, view: PreviewView) =>
    rows.set(anim.base, [...(rows.get(anim.base) ?? []), view]);
  const order = (a: SpriteAnimation) => ['se', 'ne'].indexOf(a.direction ?? '');
  const sorted = [...entry.animations].sort((a, b) => order(a) - order(b));
  for (const anim of sorted) {
    if (anim.direction === null) {
      add(anim, { label: anim.base, frames: anim.frames, flip: false });
      continue;
    }
    add(anim, { label: anim.direction.toUpperCase(), frames: anim.frames, flip: false });
    const mirror = MIRRORS[anim.direction];
    if (mirror)
      add(anim, { label: `${mirror.toUpperCase()} (mirror)`, frames: anim.frames, flip: true });
  }
  return [...rows].map(([base, views]) => ({ base, views }));
}

/** Which frame of an `count`-frame loop shows after `ms` at `fps`. */
export function frameAt(ms: number, fps: number, count: number): number {
  if (count <= 0) return 0;
  return Math.floor((ms / 1000) * fps) % count;
}
