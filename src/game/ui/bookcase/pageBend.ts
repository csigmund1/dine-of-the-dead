import { clamp, lerp } from '../motion';

/**
 * The shape of a page being turned: a strip that bends, lifts toward the player and flops down on
 * the other side. Seen from the top edge: x runs along the book from the spine, z towards the player.
 */

/** How long a turn takes, and how far through it the page lands; the rest is for the dust. */
export const TURN_MS = 620;
export const LANDED = 0.74;

export interface BendPoint {
  x: number;
  z: number;
  /** How far round the page leans here, from 0 (flat on its own side) to pi (flat on the other). */
  lean: number;
}

/**
 * The page `t` of the way through a turn, one point per pixel of its width from the spine out. Its
 * free edge is pulled ahead as it lifts and drags behind as it falls.
 */
export function bentPage(t: number, width: number): BendPoint[] {
  const fall = clamp(t / LANDED);
  const swung =
    fall < 0.45 ? 2.1 * fall * fall : lerp(0.4253, 1, 1 - (1 - (fall - 0.45) / 0.55) ** 1.55);
  const base = Math.PI * swung;
  const bend =
    fall < 0.5
      ? 1.5 * Math.sin((fall / 0.5) * Math.PI)
      : -1.75 * Math.sin(((fall - 0.5) / 0.5) * Math.PI);
  const points: BendPoint[] = [{ x: 0, z: 0, lean: base }];
  let [x, z] = [0, 0];
  for (let i = 0; i < width; i++) {
    const lean = clamp(base + bend * (i / width - 0.25), 0, Math.PI);
    x += Math.cos(lean);
    z += Math.sin(lean);
    points.push({ x, z, lean });
  }
  return points;
}

/** How high the page is held, from 0 to 1. */
export const lifted = (t: number): number => Math.sin(clamp(t / LANDED) * Math.PI);
