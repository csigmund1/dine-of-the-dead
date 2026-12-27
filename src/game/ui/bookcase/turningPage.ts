import { fillOn, type Art } from '../canvasArt';
import { clamp } from '../easing';
import type { Rect } from '../shelf/pixels';
import { bentPage, LANDED, lifted } from './pageBend';

/** Draws a page of a book on its way over (the cookbook, the scrapbook). */

const SHADE = '#2a1f33';

/** The shape of a page in one colour each: its outline, and what darkens it as it leans. */
export interface LeafShape {
  outline: Art;
  shade: Art;
}

export interface TurningPage {
  front: Art;
  back: Art;
  leaves: { front: LeafShape; back: LeafShape };
}

/** The shadow a page in the air throws. `rect` is the right-hand page; its left edge is the spine. */
export function drawPageShadow(
  context: CanvasRenderingContext2D,
  t: number,
  way: 1 | -1,
  { x: spine, y, w, h }: Rect,
): void {
  const edge = bentPage(t, w).at(-1)?.x ?? 0;
  const reach = Math.min(w, Math.round(Math.abs(edge) + 16 * lifted(t)));
  context.globalAlpha = 0.24;
  fillOn(context)(edge * way >= 0 ? spine : spine - reach, y, reach, h, SHADE);
  context.globalAlpha = 1;
}

/** The page in the air: each column of it where the bend puts it, the nearest to the player last. */
export function drawTurningPage(
  context: CanvasRenderingContext2D,
  { front, back, leaves }: TurningPage,
  t: number,
  way: 1 | -1,
  { x: spine, y, w, h }: Rect,
): void {
  const bend = bentPage(t, w);
  const high = lifted(t);
  const columns = [];
  for (let i = 0; i < w; i++) {
    const [from, to] = [bend[i], bend[i + 1]];
    if (!from || !to) continue;
    const tall = Math.round(h * (1 + (0.17 * from.z) / w));
    const ends = [spine + way * from.x, spine + way * to.x];
    // Rounded, not cut off: a page turned back then lies where it is when it has landed.
    const left = Math.round(Math.min(...ends));
    const facing = Math.cos(to.lean) >= 0;
    columns.push({
      z: (from.z + to.z) / 2,
      x: left,
      y: Math.round(y + (h - tall) / 2) + Math.round(-10 * high * (i / w) ** 2),
      w: Math.max(1, Math.round(Math.max(...ends)) - left),
      h: tall,
      facing,
      lean: Math.sin(to.lean),
      /** The column of the page's picture. */
      source: facing === way > 0 ? i : w - 1 - i,
    });
  }
  columns.sort((a, b) => a.z - b.z);
  // A page lying flat has no outline, so it comes and goes with the lift.
  context.globalAlpha = clamp(Math.min(t / 0.06, (LANDED - t) / 0.12));
  for (const c of columns) {
    const { outline } = c.facing ? leaves.front : leaves.back;
    context.drawImage(outline, c.source, 0, 1, h, c.x - 1, c.y - 1, c.w + 2, c.h + 2);
  }
  context.globalAlpha = 1;
  for (const c of columns) {
    const place = [c.source, 0, 1, h, c.x, c.y, c.w, c.h] as const;
    context.drawImage(c.facing ? front : back, ...place);
    const dark = (Math.round(c.lean * (c.facing ? 5 : 3.2)) / 5) * 0.34;
    if (dark <= 0.03) continue;
    context.globalAlpha = dark;
    context.drawImage((c.facing ? leaves.front : leaves.back).shade, ...place);
    context.globalAlpha = 1;
  }
}
