import type { Point } from '../../iso';
import { clamp, easeOut } from '../easing';
import { GOLD, INK, type Fill } from '../shelf/pixels';
import { hasLanded, type Strike } from './brainMotion';
import { drawDisc } from './cells';
import { steady, WHITE, YELLOW } from './colors';
import type { Ripple, Waking } from './flesh';
import { placeOf } from './places';

/** Lightning: it runs to the node, splinters fly, and the flesh wakes round it. */

/** How long the bolt stays after it has landed. */
const AFTERGLOW_MS = 130;
/** How long the node itself is white. */
const STRUCK_MS = 110;

/** A crackling line along `dots` between two of them. `seed` changes its shape. */
export function drawBolt(
  fill: Fill,
  dots: readonly Point[],
  from: number,
  to: number,
  seed: number,
  wide: number,
): void {
  const last = dots.length - 1;
  const point = (i: number): Point => dots[clamp(i, 0, last)] ?? { x: 0, y: 0 };
  const line: Point[] = [];
  for (let i = Math.max(0, from); i <= Math.min(last, to); i++) {
    const piece = Math.floor(i / 5);
    const f = i / 5 - piece;
    const off = (steady(piece, seed) * (1 - f) + steady(piece + 1, seed) * f - 0.5) * wide;
    const [a, b, dot] = [point(i - 3), point(i + 3), point(i)];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    line.push({
      x: Math.round(dot.x - ((b.y - a.y) / length) * off),
      y: Math.round(dot.y + ((b.x - a.x) / length) * off),
    });
  }
  const forks: Point[] = [];
  for (let i = 6; i < line.length; i += 13) {
    const root = line[i];
    if (!root || steady(i, seed) <= 0.4) continue;
    const angle = steady(i + 1, seed) * 6.28;
    let { x, y } = root;
    for (let d = 0; d < 5 + steady(i + 2, seed) * 9; d++) {
      const now = angle + (steady(i + d, seed) - 0.5) * 1.6;
      x += Math.cos(now);
      y += Math.sin(now);
      forks.push({ x: Math.round(x), y: Math.round(y) });
    }
  }
  for (const { x, y } of [...forks, ...line]) fill(x - 1, y - 1, 4, 4, INK);
  for (const { x, y } of forks) fill(x, y, 1, 1, GOLD);
  for (const { x, y } of line) fill(x, y, 2, 2, YELLOW);
  for (const { x, y } of line) fill(x, y, 1, 1, WHITE);
}

/** The lightning on its way along `line`, from the stem to the node. */
export function drawCharge(fill: Fill, strike: Strike, line: readonly Point[]): void {
  const { ms, landsMs, big } = strike;
  if (ms > landsMs + AFTERGLOW_MS || line.length === 0) return;
  const t = clamp(ms / landsMs);
  const head = Math.floor((big ? t ** 1.5 : t) * (line.length - 1));
  drawBolt(fill, line, big ? 0 : head - 60, head, Math.floor(ms / 55), big ? 11 : 7);
  const at = line[head];
  if (t >= 1 || !at) return;
  drawDisc(fill, at.x, at.y, big ? 3 : 2, GOLD);
  drawDisc(fill, at.x, at.y, 1, WHITE);
}

export const isStruck = ({ ms, landsMs }: Strike): boolean =>
  ms >= landsMs && ms < landsMs + STRUCK_MS;

/** A ring of splinters that flies off the node, white with a yellow point. */
export function drawSplinters(fill: Fill, strike: Strike, { x, y }: Point, radius: number): void {
  const { big, ms, landsMs } = strike;
  const t = (ms - landsMs) / (big ? 700 : 380);
  if (t < 0 || t > 0.62) return;
  const start = radius + 3 + easeOut(t) * (big ? 26 : 13);
  const count = big ? 13 : 8;
  for (let i = 0; i < count; i++) {
    const angle = ((i + ((i * 5) % 3) * 0.17) / count) * 6.283 + 0.3;
    const main = i % 3 === 0;
    const length = (big ? 13 : 8) * (main ? 1 : 0.6) * (1 - t) + 1;
    const broad = (main ? (big ? 5 : 3) : 2) * (1 - t * 0.5);
    for (const outline of [true, false])
      for (let d = 0; d < length; d++) {
        const w = Math.max(1, Math.round(broad * (1 - Math.abs(d / length - 0.3) / 0.75)));
        const left = Math.round(x + Math.cos(angle) * (start + d) - w / 2);
        const top = Math.round(y + Math.sin(angle) * (start + d) - w / 2);
        if (outline) fill(left - 1, top - 1, w + 2, w + 2, INK);
        else fill(left, top, w, w, d > length * 0.62 ? YELLOW : WHITE);
      }
  }
  if (t >= 0.3) return;
  const seed = Math.floor(ms / 60);
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.57 + seed;
    const arc = Array.from({ length: 15 }, (_, d) => ({
      x: Math.round(x + Math.cos(angle) * (start - 6 + d)),
      y: Math.round(y + Math.sin(angle) * (start - 6 + d)),
    }));
    drawBolt(fill, arc, 0, arc.length, seed + i, 8);
  }
}

/** How far the flesh round the node has woken; null when there is nothing left to wake. */
export function wakingBy(strike: Strike | null): Waking | null {
  if (!strike) return null;
  const { id, big, ms, landsMs } = strike;
  const spread = easeOut(clamp((ms - landsMs) / (big ? 900 : 480)));
  return { id, from: placeOf(id), reach: hasLanded(strike) ? spread * (big ? 62 : 42) : -9 };
}

/** The shudder that runs out through the flesh. */
export function shudder({ id, big, ms, landsMs, endsMs }: Strike): Ripple | null {
  const t = (ms - landsMs) / (endsMs - landsMs);
  if (t <= 0 || t >= 1) return null;
  return {
    at: placeOf(id),
    radius: easeOut(t) * (big ? 170 : 44),
    width: big ? 26 : 13,
    push: (big ? 5 : 2.6) * (1 - t),
  };
}
