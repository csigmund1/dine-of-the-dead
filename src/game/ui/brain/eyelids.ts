import { clamp, easeInOut, easeOut, lerp } from '../easing';
import { INK, type Fill } from '../shelf/pixels';
import { DEEP_RED, PLUM, RED } from './colors';

/** The way in: your own eyes close, and in the dark behind them there is your brain. */

/** The eyes are shut at this much of it, and the brain starts to show at this much. */
const SHUT = 0.42;
const SEEN = 0.48;
export const eyesShut = (shown: number): boolean => shown >= SHUT;

/** How the brain comes out of the dark: how large, and how far the dark has drawn back. */
export function appearing(shown: number, screen: { w: number; h: number }) {
  const t = clamp((shown - SEEN) / (1 - SEEN));
  return {
    zoom: lerp(0.72, 1, easeOut(t)),
    radius: easeInOut(t) * Math.hypot(screen.w, screen.h) * 0.6,
  };
}

/** Two lids that meet a little under the middle, with lashes on the upper one. */
export function drawEyelids(fill: Fill, { w, h }: { w: number; h: number }, shown: number): void {
  const t = easeInOut(clamp(shown / SHUT));
  const meet = h * 0.56;
  /** From -1 at the left to 1 at the right. */
  const across = (x: number) => (x - w / 2) / (w / 2);
  const upperEdge = (x: number) => Math.round(lerp(-(1 - across(x) ** 2) * h * 0.544 - 8, meet, t));
  for (let x = 0; x < w; x++) {
    const upper = upperEdge(x);
    const lower = Math.round(lerp(h + 8 + (1 - across(x) ** 2) * h * 0.136, meet, t));
    if (upper > 0) {
      fill(x, 0, 1, upper, INK);
      fill(x, upper - 6, 1, 2, PLUM);
      fill(x, upper - 4, 1, 2, DEEP_RED);
      fill(x, upper - 2, 1, 2, RED);
    }
    if (lower < h) {
      fill(x, lower, 1, h - lower, INK);
      fill(x, lower, 1, 2, RED);
      fill(x, lower + 2, 1, 3, DEEP_RED);
    }
  }
  // The lashes fan out from the middle, where they are longest.
  const count = Math.round(w / 11);
  for (let i = 0; i <= count; i++) {
    const root = Math.round(((i + 0.5) / (count + 1)) * w);
    const side = across(root);
    const length = Math.round((13 - 5 * Math.abs(side)) * (0.8 + ((i * 7) % 5) * 0.09));
    const top = upperEdge(root);
    if (top < -length) continue;
    for (let d = 0; d < length; d++) {
      const wide = Math.max(1, Math.round(3.4 * (1 - d / length)));
      const x = root + side * d * 0.9 + (side * d * d) / length / 2.5;
      fill(Math.round(x - wide / 2), top + d, wide, 1, INK);
    }
  }
}
