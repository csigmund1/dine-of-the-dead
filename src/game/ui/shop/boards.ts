import type { Tile } from '../../../sim/grid';
import { picture, type Art } from '../canvasArt';
import { drawText, textWidth } from '../shelf/font';
import { GOLD, INK, PAPER, type Fill } from '../shelf/pixels';
import { WOOD } from '../shelf/wood';
import type { Part } from './goods';
import { TABS_OUT } from './layout';
import { framed, pixelPicture } from './materials';

/** The pictures the shop puts together from its art: the boards, the catalogue, the plan. */

export const RED = '#9e2834';
export const BLUEPRINT = { paper: '#373e5d', line: '#455f87' };
/** Each part's colour, dark, middle and light: its tab. */
export const PART_COLORS: Record<Part, readonly [dark: string, middle: string, light: string]> = {
  kitchen: ['#5c1420', '#9e2834', '#d8504a'],
  seats: ['#5e3a22', '#8a5a32', '#b98550'],
};

/** How far left of its middle a text starts. */
export const halfOf = (text: string, bold = false): number => Math.round(textWidth(text, bold) / 2);
/** Where a text starts to stand in the middle of a picture `w` wide. */
const centred = (w: number, text: string, bold = false): number =>
  Math.round((w - textWidth(text, bold)) / 2);

function drawPin(fill: Fill, x: number, y: number): void {
  fill(x - 1, y - 1, 4, 4, INK);
  fill(x, y, 2, 2, '#d8504a');
  fill(x, y, 1, 1, '#f09990');
}

/** The board on the left wall: a heading, one thing, its name and price. */
export function poster(
  blank: Art,
  { w, h }: { w: number; h: number },
  { art, heading, name, price }: { art: Art; heading: string; name: string; price: string },
): Art {
  return picture(w, h, (context, fill) => {
    context.drawImage(framed(blank, w, h, 16), 0, 0);
    drawText(fill, heading, centred(w, heading, true), 4, PAPER, { bold: true });
    const foot = h - 15;
    for (let row = 0; row < 9; row++) {
      const half = Math.round(Math.sqrt(1 - ((row - 4) / 5) ** 2) * Math.min(38, w / 2 - 8));
      fill(Math.round(w / 2) - half, foot - 5 + row, 2 * half, 1, '#d3c1ad');
    }
    context.drawImage(art, Math.round((w - art.width) / 2), foot - art.height + 2);
    const nameW = textWidth(name, true) + 5;
    const x = Math.round((w - nameW - textWidth(price)) / 2);
    drawText(fill, name, x, h - 11, '#2a1f33', { bold: true });
    drawText(fill, price, x + nameW, h - 11, '#66543c');
  });
}

export interface BoardArt {
  frame: Art;
  felt: Art;
}

/** The staff board without anything on it. The felt is cut to size, so it never repeats. */
export const feltBoard = ({ frame, felt }: BoardArt, w: number, h: number): Art =>
  picture(w, h, (context) => {
    context.drawImage(felt, 6, 6, w - 12, h - 12, 6, 6, w - 12, h - 12);
    context.drawImage(framed(frame, w, h, 14), 0, 0);
  });

function drawDashes(fill: Fill, x: number, y: number, w: number, h: number, step: number): void {
  const [dark, on] = ['#5a2412', step - 2];
  for (let k = 0; k < w; k += step) {
    fill(x + k, y, on, 1, dark);
    fill(x + k, y + h - 1, on, 1, dark);
  }
  for (let k = 0; k < h; k += step) {
    fill(x, y + k, 1, on, dark);
    fill(x + w - 1, y + k, 1, on, dark);
  }
}

/** The staff board on the wall: everyone's photo, a poster for the next, and room for more. */
export function staffBoard(
  art: BoardArt & { worker: Art },
  { w, h }: { w: number; h: number },
  { workers, most, note }: { workers: number; most: number; note: string },
): Art {
  const { worker } = art;
  const [inset, top] = [9, 21];
  const step = (w - 2 * inset) / most;
  const cardW = Math.floor(step) - 2;
  const cardH = Math.min(46, h - 40);
  return picture(w, h, (context, fill) => {
    context.drawImage(feltBoard(art, w, h), 0, 0);
    drawText(fill, 'Staff', centred(w, 'Staff', true), 10, GOLD, { bold: true, outline: INK });
    for (let i = 0; i < most; i++) {
      const x = Math.round(inset + (i + 0.5) * step - cardW / 2);
      const middle = x + Math.floor(cardW / 2);
      if (i > workers) {
        drawDashes(fill, x, top, cardW, cardH, 4);
        continue;
      }
      fill(x + 1, top + 1, cardW, cardH, '#5a2412');
      fill(x, top, cardW, cardH, INK);
      fill(x + 1, top + 1, cardW - 2, cardH - 2, PAPER);
      if (i < workers) {
        fill(x + 2, top + 2, cardW - 4, cardH - 5, '#455f87');
        fill(x + 2, top + cardH - 11, cardW - 4, 8, '#373e5d');
        const seenH = Math.min(worker.height, cardH - 5);
        const seenW = Math.min(worker.width, cardW - 4);
        const from = Math.max(0, Math.floor((worker.width - cardW + 4) / 2));
        const left = Math.round(x + cardW / 2 - seenW / 2);
        const down = top + cardH - 3 - seenH;
        context.drawImage(worker, from, 0, seenW, seenH, left, down, seenW, seenH);
      } else {
        fill(x + 2, top + 2, cardW - 4, 3, RED);
        drawText(fill, '?', middle - 2, top + Math.floor(cardH / 2) - 2, RED, { bold: true });
        fill(x + 4, top + cardH - 5, cardW - 8, 1, '#a7a5a3');
      }
      drawPin(fill, middle - 1, top - 1);
    }
    drawText(fill, note, centred(w, note), h - 16, GOLD, { outline: INK });
  });
}

export type StaffPlace = 'hired' | 'next' | 'free';
/** A card on the staff board seen close up. */
export function staffCard(worker: Art, w: number, h: number, place: StaffPlace): Art {
  return picture(w, h + 1, (context, fill) => {
    if (place === 'free') return drawDashes(fill, 0, 0, w, h, 5);
    const next = place === 'next';
    fill(1, 1, w - 1, h, '#5a2412');
    fill(0, 0, w - 1, h, INK);
    fill(1, 1, w - 3, h - 2, PAPER);
    fill(1, h - 2, w - 3, 1, '#d3c1ad');
    if (next) drawText(fill, 'Hire me', centred(w, 'Hire me', true), 8, RED, { bold: true });
    const [x, y] = [6, next ? 21 : 7];
    const [photoW, photoH] = [w - 13, h - 18 - y];
    const floor = Math.min(16, photoH >> 2);
    const foot = y + photoH - 1;
    fill(x, y, photoW, photoH, INK);
    fill(x + 1, y + 1, photoW - 2, photoH - 2, next ? '#6b4473' : '#455f87');
    fill(x + 1, foot - floor, photoW - 2, floor, next ? '#47304f' : '#373e5d');
    const seen = Math.min(worker.height, photoH - 4);
    const down = foot - seen - (seen === worker.height ? 6 : 0);
    const left = Math.round((w - worker.width) / 2);
    context.drawImage(worker, 0, 0, worker.width, seen, left, down, worker.width, seen);
    drawPin(fill, (w >> 1) - 1, 2);
  });
}

/** The catalogue on the counter, with a tab sticking out behind it for each part. */
export const tabbedCatalogue = (book: Art, parts: readonly Part[]): Art =>
  picture(book.width, book.height + TABS_OUT, (context, fill) => {
    const room = book.width - 28;
    const w = Math.min(10, Math.floor(room / parts.length));
    parts.forEach((part, i) => {
      const x = 14 + Math.round((i * room) / parts.length);
      const [, middle, light] = PART_COLORS[part];
      fill(x - 1, 0, w + 1, TABS_OUT + 5, INK);
      fill(x, 1, w - 1, TABS_OUT + 4, middle);
      fill(x, 1, w - 1, 1, light);
      fill(x, 1, 1, TABS_OUT + 4, light);
    });
    context.drawImage(book, 0, TABS_OUT);
  });

/**
 * The plan of a floor `size` tiles a side, with what stands on it; `half` is half a tile's width.
 * If it grows, the last row and column are the new ones.
 */
export function floorPlan(
  size: number,
  half: number,
  furniture: readonly Tile[],
  grows: boolean,
): Art {
  const [w, h] = [2 * size * half + 2, size * half + 2];
  const line = 0.6 / half;
  const taken = new Set(furniture.map(({ col, row }) => `${col} ${row}`));
  return pixelPicture(w, h, (x, y) => {
    const [across, down] = [(x + 0.5 - w / 2) / half, (y - 0.5) / (half / 2)];
    const [col, row] = [(down + across) / 2, (down - across) / 2];
    if (col < 0 || row < 0 || col >= size || row >= size) return null;
    const [c, r] = [Math.floor(col), Math.floor(row)];
    const inTile = (at: number) => at % 1 > 0.2 && at % 1 < 0.8;
    if (taken.has(`${c} ${r}`) && inTile(col) && inTile(row)) return '#779abd';
    const onLine = col % 1 < line || row % 1 < line || col > size - line || row > size - line;
    if (grows && (c === size - 1 || r === size - 1)) {
      if (onLine) return GOLD;
      return (x + y) % 3 ? '#455f87' : '#d8a741';
    }
    return onLine ? '#8b9ab1' : null;
  });
}

/** A corner of a diner, for what is picked in the catalogue to stand in. */
export const showRoom = (w: number, h: number): Art =>
  picture(w, h, (_, fill) => {
    const floor = Math.round(h * 0.62);
    fill(0, 0, w, h, INK);
    for (let x = 1; x < w - 1; x++) fill(x, 1, 1, floor, x % 12 < 6 ? '#9a6a9e' : '#6b4473');
    fill(1, floor - 12, w - 2, 12, WOOD.face);
    for (let x = 1; x < w - 2; x += 10) fill(x, floor - 11, 1, 11, WOOD.dark);
    fill(1, floor - 13, w - 2, 2, WOOD.lip);
    fill(1, floor, w - 2, h - floor - 1, '#9a6a9e');
    for (let y = floor; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const [u, v] = [x - w / 2, (y - floor) * 2];
        const odd = (Math.floor((u + v) / 24) + Math.floor((v - u) / 24)) & 1;
        if (odd) fill(x, y, 1, 1, '#6b4473');
      }
    fill(1, floor, w - 2, 1, INK);
  });
