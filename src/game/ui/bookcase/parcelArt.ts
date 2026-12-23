import { picture, pixelsOf, toAndFro, type Art } from '../canvasArt';
import { clamp } from '../motion';
import { drawText, textWidth, wrapText } from '../shelf/font';
import { INK, type Fill } from '../shelf/pixels';
import { BOOK_HEIGHT } from './layout';

/**
 * A new cookbook in its brown paper. PixelLab drew the parcel and its two animations; the label's
 * words and the parcel's side are ours.
 */

export interface ParcelArt {
  /** The parcel from the front, its label blank. */
  parcel: Art;
  /** Seven frames side by side. */
  knock: Art;
  /** Fifteen frames side by side, see-through where the cover shows. */
  unwrap: Art;
}

/** The animations' frames, and where the parcel's corner is in them. */
const FRAME = 128;
const CORNER = { x: 15, y: 8 };
/** The middle of the label, and how wide a line on it can be. */
const LABEL = { x: 50, y: 65, w: 64 };
const LINE = 9;

/** What the label says, in the place of the parcel's front. */
export const labelArt = (text: string): Art =>
  picture(98, BOOK_HEIGHT, (_, fill) => {
    const lines = wrapText(text, LABEL.w);
    const top = LABEL.y - Math.round((lines.length * LINE - 2) / 2);
    lines.forEach((line, i) =>
      drawText(fill, line, Math.round(LABEL.x - textWidth(line) / 2), top + i * LINE, '#2a1f33'),
    );
  });

export const parcelFront = (parcel: Art, label: Art): Art =>
  picture(parcel.width, parcel.height, (context) => {
    context.drawImage(parcel, 0, 0);
    context.drawImage(label, 0, 0);
  });

/** Calm paper on the front, and the string round it, that the side is made of. */
const PAPER_FROM = { x: 6, y: 50, w: 8, h: 35 };
const TIE = { from: 27, to: 34 };
const CORD = { x: 47, y: 94, w: 6, h: 15 };
const DARKER: Readonly<Record<string, string>> = {
  '#d3c1ad': '#b98550',
  '#f3aa75': '#b98550',
  '#b98550': '#8a5a32',
  '#8a5a32': '#5e3a22',
  '#5e3a22': '#3b2418',
};
const darker = (color: string): string => DARKER[color] ?? color;

/** The parcel standing among the books, `w` wide. */
export function parcelSide(parcel: Art, w: number, h = BOOK_HEIGHT): Art {
  const front = pixelsOf(parcel);
  const at = (x: number, y: number) => front[y]?.[x] ?? null;
  return picture(w, h, (_, fill) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const column = toAndFro(x + (y >> 5) * 3, PAPER_FROM.x, PAPER_FROM.w);
        let color = at(column, toAndFro(y, PAPER_FROM.y, PAPER_FROM.h)) ?? '#8a5a32';
        if (color === INK) color = '#8a5a32';
        if (x >= w - 4 || y >= h - 2) color = darker(color);
        if (x === w - 1) color = darker(color);
        if (x === 0 || y === 0) color = '#b98550';
        if (y >= TIE.from && y <= TIE.to)
          color = at(toAndFro(x, PAPER_FROM.x, PAPER_FROM.w), y) ?? color;
        fill(x, y, 1, 1, color);
      }
    const middle = (w >> 1) - 3;
    for (let y = 0; y < h; y++)
      for (let i = 0; i < CORD.w; i++) {
        const color = at(CORD.x + i, toAndFro(y, CORD.y, CORD.h));
        if (color) fill(middle + i, y, 1, 1, color);
      }
  });
}

/** The frames of one knock, and where each holds the parcel. */
const KNOCK = [1, 2, 1, 2, 3, 4, 5, 6];
const KNOCK_AT = [
  [0, 0],
  [2, -2],
  [-2, -2],
  [0, -2],
  [0, -2],
  [0, -2],
  [0, 0],
] as const;
const KNOCK_FRAME_MS = 65;
const KNOCK_EVERY_MS = 2600;
const FIRST_KNOCK_MS = 700;

/** The frame of the knock at `ms` after the parcel came out, or null while it stands still. */
export function knockFrame(ms: number): number | null {
  if (ms < FIRST_KNOCK_MS) return null;
  const step = Math.floor(((ms - FIRST_KNOCK_MS) % KNOCK_EVERY_MS) / KNOCK_FRAME_MS);
  return KNOCK[step] ?? null;
}

/** The parcel mid-knock; its corner is at `x`, `y` when it stands still. */
export function drawKnock(
  context: CanvasRenderingContext2D,
  { knock }: ParcelArt,
  label: Art,
  x: number,
  y: number,
  frame: number,
): void {
  const [dx, dy] = KNOCK_AT[frame] ?? [0, 0];
  drawFrame(context, knock, frame, x - CORNER.x, y - CORNER.y);
  context.drawImage(label, x + dx, y + dy);
}

export const UNWRAP_MS = 950;
const UNWRAP_FRAMES = 15;
/** Until here the parcel is whole, and must hide the whole book. */
export const UNWRAP_OPENS = 0.66;
/** How far either half of the label has moved from the middle, from the frame it tears in. */
const LABEL_APART = [0, 0, 0, 0, 0, 0, 0, 1, 3, 6, 12];

/** The paper coming off, `t` of the way through; the book's cover is drawn before it. */
export function drawUnwrapping(
  context: CanvasRenderingContext2D,
  fill: Fill,
  { unwrap }: ParcelArt,
  label: Art,
  x: number,
  y: number,
  t: number,
): void {
  const frame = clamp(Math.floor(t * UNWRAP_FRAMES), 0, UNWRAP_FRAMES - 1);
  const apart = LABEL_APART[frame];
  const paper = picture(FRAME, FRAME, (frameContext) => {
    drawFrame(frameContext, unwrap, frame, 0, 0);
    if (apart === undefined) return;
    const words = picture(FRAME, FRAME, (words) => {
      const half = FRAME / 2 - CORNER.x;
      const rest = label.width - half;
      const h = label.height;
      words.drawImage(label, 0, 0, half, h, CORNER.x - apart, CORNER.y, half, h);
      words.drawImage(label, half, 0, rest, h, CORNER.x + half + apart, CORNER.y, rest, h);
    });
    frameContext.globalCompositeOperation = 'source-atop'; // only where there is still paper
    frameContext.drawImage(words, 0, 0);
  });
  context.drawImage(paper, x - CORNER.x, y - CORNER.y);
  drawScraps(fill, x, y, t);
}

/** Bits of paper that drop as it tears. */
function drawScraps(fill: Fill, x: number, y: number, t: number): void {
  for (let i = 0; i < 12; i++) {
    const fallen = (t - 0.42 - (i % 4) * 0.06) / 0.5;
    if (fallen <= 0 || fallen > 1) continue;
    const side = i % 2 ? 1 : -1;
    const left = Math.round(x + 49 + side * (10 + i * 3 + fallen * 16));
    const top = Math.round(y + 14 + i * 8 + fallen * fallen * 70 - fallen * 8);
    const w = 5 - (i % 3);
    fill(left - 1, top - 1, w + 2, 5, INK);
    fill(left, top, w, 3, i % 3 ? '#8a5a32' : '#d3c1ad');
    fill(left, top, w, 1, i % 3 ? '#b98550' : '#e8e4d7');
  }
}

const drawFrame = (
  context: CanvasRenderingContext2D,
  strip: Art,
  frame: number,
  x: number,
  y: number,
): void => context.drawImage(strip, FRAME * frame, 0, FRAME, FRAME, x, y, FRAME, FRAME);
