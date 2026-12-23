import { type Art } from '../canvasArt';
import { clamp, lerp } from '../motion';
import { INK, type Fill } from '../shelf/pixels';
import { BOOK_HEIGHT } from './layout';

/** A book turning from its spine to its cover as it is taken out. */

/** The strip down the left of a cover: the rounded back of the book. */
export const HINGE = 12;

/** How wide a book `turned` this far is: from 0, its spine, to 1, its cover. */
export function turnedWidth(spineW: number, coverW: number, turned: number): number {
  if (turned <= 0) return spineW;
  if (turned >= 1) return coverW;
  const round = Math.sin((turned * Math.PI) / 2);
  return Math.round(lerp(spineW, HINGE, round)) + Math.round((coverW - HINGE) * round);
}

/** Draws it with its left edge at `x` and its foot at `foot`. */
export function drawTurnedBook(
  context: CanvasRenderingContext2D,
  fill: Fill,
  { spine, cover }: { spine: Art; cover: Art },
  x: number,
  foot: number,
  turned: number,
): void {
  if (turned >= 1) {
    context.drawImage(cover, x, foot - cover.height + 2);
    return;
  }
  const outline = (w: number, h: number) => {
    fill(x, foot - h, w, h + 2, INK);
    fill(x - 1, foot - h + 1, w + 2, h, INK);
  };
  if (turned <= 0) {
    outline(spine.width, spine.height);
    context.drawImage(spine, x, foot - spine.height + 1);
    return;
  }
  const round = Math.sin((turned * Math.PI) / 2);
  const spineW = Math.round(lerp(spine.width, HINGE, round));
  const front = cover.width - HINGE;
  const frontW = Math.max(1, Math.round(front * round));
  const h = Math.round(lerp(BOOK_HEIGHT, cover.height - 2, turned));
  const top = foot - h + 1;
  outline(spineW + frontW, h);
  context.drawImage(spine, 0, 0, spine.width, spine.height, x, top, spineW, h);
  // The cover's own strip comes round from the hinge, over the spine.
  const strip = Math.round(HINGE * clamp((turned - 0.35) / 0.6));
  if (strip > 0) {
    const w = Math.round((spineW * strip) / HINGE);
    context.drawImage(cover, HINGE - strip, 1, strip, cover.height - 2, x + spineW - w, top, w, h);
  }
  context.drawImage(cover, HINGE, 1, front - 1, cover.height - 2, x + spineW, top, frontW, h);
}
