import { LINE } from './details';
import type { Fill, Rect } from '../shelf/pixels';
import type { EncyclopediaImage } from '../../artUrls';
import type { DishId } from '../../../sim/dishes';
import type { ZombieSprite } from '../../pose';
import type { Side } from '../bookcase/leaves';
import { mirrored, picture, resized, toAndFro, type Art } from '../canvasArt';
import { noise } from '../noise';
import { drawText, textWidth } from '../shelf/font';
import type { ScrapbookLayout } from './layout';
import type { Spread } from './spreads';

/**
 * The scrapbook's cover, paper and photo mounts at the sizes a window needs. The art is never
 * stretched: plain parts are repeated, or left out.
 */

export const TEXT = { ink: '#2a1f33', soft: '#3a3632', line: '#888373', name: '#5c1420' };
export const SHADE = '#3b2418';

/** Everything the scrapbook is drawn with. */
export interface ScrapbookPictures {
  art: Record<EncyclopediaImage, Art>;
  /** Each zombie in one still frame of its walk. */
  zombies: Record<ZombieSprite, Art>;
  /** The favorites that have a picture, by dish. */
  dishes: Readonly<Partial<Record<DishId, Art>>>;
}

/** Makes a picture once and keeps it under `key`. */
export type Keep = (key: string, make: () => Art) => Art;

/** What everything here is drawn from. */
export interface Kit {
  pictures: ScrapbookPictures;
  layout: ScrapbookLayout;
  keep: Keep;
}

export function centred(
  fill: Fill,
  text: string,
  middle: number,
  y: number,
  color: string,
  bold = false,
): void {
  drawText(fill, text, Math.round(middle - textWidth(text, bold) / 2), y, color, { bold });
}

/** The line across the top of a page, and what stands over it. */
export function heading(fill: Fill, page: Rect, text: string, isTitle = false): void {
  centred(fill, text, page.x + page.w / 2, page.y + 8, isTitle ? TEXT.name : TEXT.soft, isTitle);
  headLine(fill, page);
}

export const headLine = (fill: Fill, { x, y, w }: Rect): void =>
  fill(x + 8, y + 19, w - 16, 1, TEXT.line);

/** Lines of text one under the other. */
export const drawLines = (
  fill: Fill,
  lines: readonly string[],
  x: number,
  y: number,
  color: string,
  style?: { bold?: boolean },
): void => lines.forEach((line, k) => drawText(fill, line, x, y + LINE * k, color, style));

/** A dashed line between parts of a page. */
export function dashes(fill: Fill, left: number, right: number, y: number): void {
  for (let x = left; x < right; x += 5) fill(x, y, 3, 1, TEXT.line);
}

/**
 * Which row or column of a picture `own` long comes at each place along `length`. A longer one
 * repeats the plain `band` before `grow`, there and back; a shorter one leaves out what is at `drop`.
 */
export function along(length: number, own: number, grow: number, band: number, drop = grow) {
  const after = own - grow;
  return (i: number): number => {
    if (length <= own) return i < drop ? i : own - (length - i);
    if (i < grow) return i;
    if (i >= length - after) return own - (length - i);
    return 2 * grow - band - 1 - toAndFro(i - grow, grow - band, band);
  };
}

/** The spine's strip on the cover, and half the width of it that shows between the open boards. */
const SPINE = 24;
const SPINE_HALF = 9;
/** Rows of the cover that can be repeated, and where rows can be left out: both under its label. */
const coverRows = (h: number, own: number) => along(h, own, 150, 34, 112);

/** The closed book's front. */
export const frontCover = ({ pictures, keep }: Kit, w: number, h: number): Art =>
  keep(`front ${w} ${h}`, () => {
    const { cover } = pictures.art;
    const sized = resized(cover, w, h, along(w, cover.width, 44, 14), coverRows(h, cover.height));
    return picture(w, h, (context, fill) => {
      const middle = Math.round(w / 2);
      context.drawImage(sized, 0, 0);
      centred(fill, 'Guests', middle + 10, 78, TEXT.name, true);
      for (let k = 0; k < 60; k++)
        if (noise(k, 3) > 0.12) fill(middle - 20 + k, 90, 1, 1, TEXT.line);
    });
  });

/** The board under one side's pages: only its edge is seen. */
const board = (kit: Kit, side: Side, w: number, h: number): Art =>
  kit.keep(`board ${side} ${w} ${h}`, () => {
    if (side === 'left') return mirrored(board(kit, 'right', w, h));
    const { cover } = kit.pictures.art;
    const own = cover.width - SPINE;
    const plain = picture(own, cover.height, (context) => context.drawImage(cover, -SPINE, 0));
    return resized(plain, w, h, along(w, own, 90, 34), coverRows(h, cover.height));
  });

/** The open cover, and the edges of the pages lying on it. */
export function drawBoards(context: CanvasRenderingContext2D, fill: Fill, kit: Kit): void {
  const { spine, top, rim, page, single } = kit.layout;
  const { cover } = kit.pictures.art;
  const [w, h] = [page.w + rim, page.h + 2 * rim];
  context.drawImage(board(kit, 'right', w, h), spine, top - rim);
  context.drawImage(board(kit, 'left', w, h), spine - w, top - rim);
  const strip = (from: number, y: number) =>
    context.drawImage(
      ...([cover, 0, from, 2 * SPINE_HALF, rim] as const),
      ...([spine - SPINE_HALF, y, 2 * SPINE_HALF, rim] as const),
    );
  strip(0, top - rim);
  strip(cover.height - rim, top + page.h);
  const left = single ? -20 : spine - page.w;
  const across = spine + page.w - left;
  for (let k = 2; k > 0; k--) {
    fill(left - k - 1, top - 1, across + 2 * k + 2, page.h + k + 2, '#957e54');
    fill(left - k, top, across + 2 * k, page.h + k, '#d3c1ad');
  }
}

type Sheet = 1 | 2 | 3 | 4;
/** Which sheet each opening has: a plain one between those with a mark. */
const SHEETS: Record<Side, readonly [Sheet, ...Sheet[]]> = {
  left: [4, 4, 4, 1, 3], // a crease would run behind the return arrow
  right: [4, 2, 4, 1, 3],
};
/** How dark the paper is near the spine: pixels away from it, and how much. */
const GUTTER = [
  [0, 0.32],
  [1, 0.2],
  [2, 0.14],
  [4, 0.09],
  [6, 0.05],
] as const;

function sheetOf(spread: Spread, side: Side): Sheet {
  const order = spread.kind === 'photos' ? spread.n : spread.kind === 'guest' ? spread.i + 2 : 4;
  const sheets = SHEETS[side];
  return sheets[order % sheets.length] ?? sheets[0];
}

/** An opening's paper on one side. */
export function paperOf({ pictures, layout, keep }: Kit, spread: Spread, side: Side): Art {
  const sheet = sheetOf(spread, side);
  return keep(`paper ${sheet} ${side}`, () => {
    const { w, h } = layout.page;
    const art = pictures.art[`page-${sheet}`];
    const sized = resized(
      art,
      w,
      h,
      // From the outer edge in, which has the marks; a wider page repeats some of its middle.
      w <= art.width ? (x) => art.width - w + x : along(w, art.width, 100, 60),
      (y) => (y < h >> 1 ? y : art.height - h + y),
    );
    return picture(w, h, (context, fill) => {
      context.drawImage(side === 'right' ? sized : mirrored(sized), 0, 0);
      for (const [away, dark] of GUTTER) {
        context.globalAlpha = dark;
        fill(side === 'left' ? w - 1 - away : away, 0, away > 1 ? 2 : 1, h, SHADE);
      }
      context.globalAlpha = 1;
    });
  });
}

/** Where the picture goes in each mount (measured on the art; bookArt.test.ts measures it again). */
export const MOUNTS = {
  small: { image: 'mount-small', w: 72, h: 65, window: { x: 6, y: 5, w: 60, h: 46 } },
  large: { image: 'mount-large', w: 132, h: 157, window: { x: 14, y: 14, w: 104, h: 104 } },
} as const;
export type MountSize = keyof typeof MOUNTS;

/** The see-through window of a mount whose card is `card`, with `foot` of it below. */
export function windowIn(size: MountSize, card: Rect, foot: number): Rect {
  const { w, window } = MOUNTS[size];
  return {
    x: card.x + window.x,
    y: card.y + window.y,
    w: window.w - (w - card.w),
    h: card.h - window.y - foot,
  };
}

/** A mount for a photo: its window as large as the card leaves it, its corners as they are. */
export const mountOf = (
  { pictures, keep }: Kit,
  size: MountSize,
  { w, h }: { w: number; h: number },
  foot: number,
): Art =>
  keep(`mount ${size} ${w} ${h} ${foot}`, () => {
    const { image, w: own, h: tall, window } = MOUNTS[size];
    const end = h - foot;
    const [ownEnd, middle] = [window.y + window.h, window.y + (window.h >> 1)];
    return resized(
      pictures.art[image],
      w,
      h,
      (x) => (x < w >> 1 ? x : own - (w - x)),
      (y) => {
        if (y < end) return y < middle ? y : Math.max(middle, ownEnd - (end - y));
        // Under the window: its lower edge, plain card, then the corners.
        return y - end < 3 ? ownEnd + y - end : Math.max(ownEnd + 3, tall - (h - y));
      },
    );
  });

/** Round what the keyboard is on: the shelves' gold ring can't be seen on paper. */
export function drawInkRing(fill: Fill, { x, y, w, h }: Rect): void {
  const [left, top, wide, high] = [x - 3, y - 3, w + 6, h + 6];
  for (const at of [top, top + high - 2]) fill(left, at, wide, 2, TEXT.name);
  for (const at of [left, left + wide - 2]) fill(at, top, 2, high, TEXT.name);
}
