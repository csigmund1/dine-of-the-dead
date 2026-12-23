import { isOwned, type ShelfBook } from '../../../sim/cookbook';
import { easeOut, lerp } from '../easing';
import { bookRow, BOOKS_FLOOR, BUTTON_RECTS, RIGHT, type ShelfStatus } from '../shelf/paintShelf';
import { INK, type Fill } from '../shelf/pixels';
import { HUD_PIXEL } from '../shelf/wood';
import { drawSmallCase, fullyDrawn } from './casework';
import { BOOK_HEIGHT, footOnShelf, type CaseLayout } from './layout';
import type { Looks } from './looks';
import { BOOK_COLORS, drawPlainSpine } from './spineArt';

/** The case on its way out of the HUD's shelf or back, its books with it; `grown` goes from 0 to 1. */
export function drawGrowing(
  context: CanvasRenderingContext2D,
  fill: Fill,
  looks: Looks,
  shelf: readonly ShelfBook[],
  hud: Pick<ShelfStatus, 'books' | 'parcel'>,
  layout: CaseLayout,
  grown: number,
): void {
  const { scale, post } = layout;
  const e = easeOut(grown);
  const between = (from: number, to: number) => Math.round(lerp(from, to, e));
  // The HUD's shelf, in this picture's pixels.
  const hudPixel = HUD_PIXEL / scale;
  const corner = {
    x: (window.innerWidth - RIGHT.w * HUD_PIXEL) / scale,
    y: (window.innerHeight - RIGHT.h * HUD_PIXEL) / scale,
  };
  const from = BUTTON_RECTS.cook;
  const x = between(corner.x + (from.x - 1) * hudPixel, layout.x);
  const y = between(corner.y + from.y * hudPixel, layout.y);
  const w = between(from.w * hudPixel, layout.w);
  const h = between((from.h - 7) * hudPixel, layout.h);
  const down = h / layout.h;
  const shape = { w, h, plinth: Math.round(layout.plinth * e * down), post };
  const whole = fullyDrawn(shape);
  if (whole) looks.drawCase(context, x, y, shape);
  else drawSmallCase(fill, x, y, shape);
  const inset = whole ? post : Math.min(4, Math.floor(w / 4));
  for (const at of layout.shelves) {
    const front = Math.round(y + (at - layout.y) * down);
    if (whole) looks.drawShelf(context, x + inset, front, w - 2 * inset);
    else fill(x + inset, front, w - 2 * inset, 2, '#8a5a32');
  }
  const row = new Map(bookRow(hud).map((book) => [book.id, book]));
  shelf.forEach((book, i) => {
    const place = layout.books[i];
    if (!place) return;
    const start = row.get(book.id);
    if (!start && grown < 0.55) return; // another parcel, not on the HUD
    const foot = footOnShelf(place.shelf);
    const size = start
      ? {
          x: between(corner.x + start.at * hudPixel, place.x),
          foot: between(corner.y + BOOKS_FLOOR * hudPixel, foot),
          w: between((start.pixels[0]?.length ?? 0) * hudPixel, place.w),
          h: between(start.pixels.length * hudPixel, BOOK_HEIGHT),
        }
      : {
          x: Math.round(x + (place.x - layout.x) * (w / layout.w)),
          foot: Math.round(y + (foot - layout.y) * down),
          w: Math.round((place.w * w) / layout.w),
          h: Math.round(BOOK_HEIGHT * down),
        };
    const [wide, tall] = [Math.max(3, size.w), Math.max(8, size.h)];
    const top = size.foot - tall + 1;
    fill(size.x - 1, top - 1, wide + 2, tall + 2, INK);
    if (isOwned(book)) {
      drawPlainSpine(fill, book.id, size.x, top, wide, tall);
      fill(size.x + Math.round(wide * 0.36), top + 5, 1, tall - 7, BOOK_COLORS[book.id].light);
    } else {
      context.drawImage(looks.parcel(wide, tall), size.x, top);
    }
  });
}
