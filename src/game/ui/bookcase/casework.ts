import { resized, picture, mirrored, pixelsOf, toAndFro, type Art } from '../canvasArt';
import { clamp } from '../motion';
import { drawPixels, INK, outlined, type Fill } from '../shelf/pixels';
import { BOOKEND } from '../shelf/objects';
import { CROWN, footOnShelf, OVERHANG } from './layout';

/**
 * The bookcase, its shelves and its stand. PixelLab drew the case small, with two shelves; here it
 * is cut into pieces and its plain parts repeated, so it reaches any size without being stretched.
 */

const WOOD = { top: '#8a5a32', lip: '#b98550', face: '#5e3a22', dark: '#3b2418' };
/** What shows where a book was taken out. */
const HOLE = '#1d1b1f';
const WEB = ['#4c545d', '#6c7992', '#8b9ab1'];

export interface CaseShape {
  w: number;
  h: number;
  plinth: number;
  post: number;
}
/** How far the picture of a case reaches past it on every side: its crown, corners and outline. */
export const CASE_MARGIN = { x: OVERHANG + 1, y: 2 };

/** The whole case, empty and without its shelves. */
export function casePicture(source: Art, { w, h, plinth, post }: CaseShape): Art {
  const crown = crownOf(h);
  const [x, y] = [CASE_MARGIN.x, CASE_MARGIN.y];
  const inside = { w: w - 2 * post, h: h - crown - plinth };
  return picture(w + 2 * x, h + 2 * y, (context, fill) => {
    const put = (art: Art, atX: number, atY: number) => context.drawImage(art, atX, atY);
    const piece = (sx: number, sy: number, pw: number, ph: number, atX: number, atY: number) =>
      context.drawImage(source, sx, sy, pw, ph, atX, atY, pw, ph);
    fill(x - 1, y + crown - 2, w + 2, h - crown + 3, INK);

    // The planks at the back, and their right edge.
    const planks = (i: number) => (i < 21 ? 14 + i : toAndFro(i - 21, 35, 105));
    put(resized(source, inside.w, inside.h + 6, planks, plankRow), x + post, y + crown);
    const edge = (j: number) => (j < 7 ? 52 + j : toAndFro(j - 7, 58, 18));
    put(
      resized(source, 21, inside.h + 6, (i) => 148 + i, edge),
      x + w - post - 21,
      y + crown,
    );

    // Posts; a thin one leaves out its middle.
    const down = (j: number) => toAndFro(j, 18, 60);
    const thin = post < 11;
    const left = (i: number) => 3 + (thin && i > 2 ? i + 4 : i);
    const right = (i: number) => 169 + (thin && i > 4 ? i + 4 : i);
    put(resized(source, post, h - crown, left, down), x, y + crown);
    put(resized(source, post, h - crown, right, down), x + w - post, y + crown);
    fill(x + post - 1, y + crown, 1, inside.h, INK);
    fill(x + w - post, y + crown, 1, inside.h, INK);
    put(cobweb(source), x + post, y + crown);

    // The base board, with moss along its foot and iron on its corners.
    const board = y + h - plinth;
    fill(x - 1, board - 1, w + 2, plinth + 2, INK);
    const boardRow = (j: number) =>
      j < 3 ? 82 + j : j >= plinth - 3 ? 90 + (j - plinth + 3) : toAndFro(j - 3, 85, 5);
    put(
      resized(source, w, plinth, (i) => toAndFro(i, 50, 90), boardRow),
      x,
      board,
    );
    const moss = Math.min(9, plinth - 3);
    piece(13, 93 - moss, 38, moss, x + 12, y + h - moss);
    piece(143, 93 - moss, 27, moss, x + w - 39, y + h - moss);
    piece(0, 81, 14, 13, x - 2, y + h - 12);
    piece(169, 81, 14, 13, x + w - 12, y + h - 12);

    // The crown.
    const tall = crown - 2;
    fill(x - 6, y - 1, w + 12, tall + 2, INK);
    const crownRow = (j: number) =>
      j < 5 ? 2 + j : j >= tall - 3 ? 11 + (j - tall + 3) : toAndFro(j - 5, 6, 6);
    put(
      resized(source, w + 2 * OVERHANG, tall, (i) => toAndFro(i, 26, 130), crownRow),
      x - OVERHANG,
      y,
    );
    const corner = y + Math.floor((tall - 14) / 2);
    piece(0, 1, 14, 14, x - 6, corner);
    piece(169, 1, 14, 14, x + w - 8, corner);
  });
}

/** Whether the case is big enough for its picture, or still growing out of the HUD's shelf. */
export const fullyDrawn = ({ w, h }: Pick<CaseShape, 'w' | 'h'>): boolean =>
  w >= 150 && crownOf(h) >= 18;

const crownOf = (h: number): number => clamp(Math.round(h * 0.13), 6, CROWN);

/** Two stretches of the planks take turns going down, so nothing on them repeats in a line. */
function plankRow(j: number): number {
  if (j < 7) return 15 + j;
  const block = Math.floor((j - 7) / 18);
  const row = (j - 7) % 18;
  return (block % 4 < 2 ? 58 : 22) + (block % 2 ? 17 - row : row);
}

/** The case's cobweb, turned to hang in the left corner. */
function cobweb(source: Art): Art {
  const web = pixelsOf(source, { x: 140, y: 15, w: 28, h: 21 });
  const only = web.map((row) => row.map((color) => (color && WEB.includes(color) ? color : null)));
  return mirrored(picture(28, 21, (_, fill) => drawPixels(fill, only, 0, 0)));
}

/** The case while it is small: plain boards. */
export function drawSmallCase(fill: Fill, x: number, y: number, shape: Omit<CaseShape, 'post'>) {
  const { w, h, plinth } = shape;
  const crown = crownOf(h);
  const post = Math.min(4, Math.floor(w / 4));
  fill(x - 2, y - 1, w + 4, h + 2, INK);
  fill(x, y + crown, w, h - crown, WOOD.top);
  fill(x + post, y + crown, w - 2 * post, h - crown - plinth, '#2a1f33');
  fill(x - 1, y, w + 2, crown - 1, WOOD.face);
  fill(x - 1, y, w + 2, 1, WOOD.lip);
  fill(x, y + h - plinth, w, plinth, WOOD.face);
}

/** How far a shelf's top runs back from its front edge. */
export const SHELF_DEPTH = 8;

/** A shelf board; its front edge is `SHELF_DEPTH` down the picture. */
export function shelfPicture(source: Art, w: number): Art {
  const depth = SHELF_DEPTH;
  const column = (i: number) =>
    i < 12 ? 17 + i : i >= w - 12 ? 166 - (w - 1 - i) : toAndFro(i - 12, 29, 115);
  const row = (j: number) => {
    if (j < depth) return j === 0 ? 40 : j >= depth - 3 ? 42 + (j - depth + 3) : 42;
    return j < depth + 6 ? 45 + (j - depth) : 51;
  };
  return resized(source, w, depth + 7, column, row);
}

/** The stand, its middle at `x` on the shelf at `shelf`. Its bar and hooks go in front of a book. */
export function drawStand(
  context: CanvasRenderingContext2D,
  fill: Fill,
  stand: Art,
  x: number,
  shelf: number,
  part: 'back' | 'front',
): void {
  const foot = shelf - 3;
  const [left, top] = [x - 30, foot - 96];
  if (part === 'back') {
    fill(left, foot + 1, 8, 1, WOOD.dark);
    fill(left + 53, foot + 1, 8, 1, WOOD.dark);
    context.drawImage(stand, left, top);
    return;
  }
  for (const [sx, sy, w, h] of [
    [0, 76, 60, 21],
    [0, 70, 9, 7],
    [52, 70, 8, 7],
  ] as const)
    context.drawImage(stand, sx, sy, w, h, left + sx, top + sy, w, h);
}

/** Where a book touches its shelf. */
export function drawFootShadow(fill: Fill, x: number, w: number, shelf: number): void {
  const foot = footOnShelf(shelf);
  fill(x - 1, foot + 1, w + 4, 1, WOOD.dark);
  fill(x + w + 1, foot, 2, 1, WOOD.dark);
}

/** The dark place a book was taken from. With books on one side only, just the edge of that one. */
export function drawGap(
  fill: Fill,
  {
    x,
    w,
    shelf,
    between,
  }: { x: number; w: number; shelf: number; between: { left: boolean; right: boolean } },
  height: number,
): void {
  const foot = footOnShelf(shelf);
  if (!between.left || !between.right) {
    if (between.left) fill(x, foot - height + 5, 4, height - 5, HOLE);
    return;
  }
  fill(x, foot - height + 1, w, height, INK);
  fill(x + 4, foot - height + 6, w - 4, height - 5, HOLE);
  fill(x, foot + 1, w, 2, WOOD.dark);
  fill(x + 4, foot + 2, w - 4, 2, WOOD.face);
}

export function drawBookend(fill: Fill, x: number, shelf: number): void {
  drawFootShadow(fill, x, 10, shelf);
  drawPixels(fill, outlined(BOOKEND), x, footOnShelf(shelf) - BOOKEND.length);
}
