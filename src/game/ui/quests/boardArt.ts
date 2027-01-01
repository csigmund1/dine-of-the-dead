import { noise } from '../noise';
import { drawText, textWidth } from '../shelf/font';
import { INK, PAPER, type Fill, type Rect } from '../shelf/pixels';
import { WOOD } from '../shelf/wood';

/** What the quest board is made of. Placeholder art (art/final/quests/README.md). */

const PLANK = { height: 17, face: '#5e3a22', light: '#8a5a32', dark: '#3b2418' };
const SLATE = { moss: '#35552f', dark: '#41454d', light: '#4c545d', edge: '#667077' };

/** A parish notice board: planks between two posts, under a little slate roof. */
export function paintBoard(
  fill: Fill,
  { w, h, roof, foot }: { w: number; h: number; roof: number; foot: number },
): void {
  for (const x of [10, w - 20]) {
    fill(x, 4, 10, h - 4, INK);
    fill(x + 1, 4, 8, h - 5, WOOD.face);
    fill(x + 1, 4, 2, h - 5, WOOD.top);
    fill(x + 7, 4, 2, h - 5, WOOD.dark);
  }
  drawPlanks(fill, w, roof - 3, h - foot);
  drawRoof(fill, w, roof);
}

function drawPlanks(fill: Fill, w: number, top: number, bottom: number): void {
  fill(4, top, w - 8, bottom - top, INK);
  for (let y = top + 1; y < bottom - 1; y += PLANK.height) {
    const h = Math.min(PLANK.height - 1, bottom - 1 - y);
    fill(5, y, w - 10, h, PLANK.face);
    fill(5, y, w - 10, 1, PLANK.light);
    fill(5, y + h - 1, w - 10, 1, PLANK.dark);
    for (let i = 0; i < w - 40; i += 20 + Math.floor(noise(i, y) * 40)) {
      const length = 8 + Math.floor(noise(i) * 16);
      const color = noise(i, 4) > 0.6 ? PLANK.light : PLANK.dark;
      fill(8 + i, y + 3 + Math.floor(noise(y, i) * 10), length, 1, color);
    }
  }
}

function drawRoof(fill: Fill, w: number, roof: number): void {
  for (let y = 0; y < roof; y += 7) {
    const inset = Math.max(0, Math.round((roof - 7 - y) * 1.1));
    fill(inset, y, w - 2 * inset, 8, INK);
    for (let x = inset + 1; x < w - inset - 2; x += 12) {
      const width = Math.min(11, w - inset - 1 - x);
      const c = noise(x, y);
      fill(x, y + 1, width, 6, c > 0.75 ? SLATE.light : c < 0.2 ? SLATE.moss : SLATE.dark);
      fill(x, y + 1, width, 1, SLATE.edge);
    }
  }
}

/** A sheet of Digby's paper; the story's has a black mourning edge. */
export function drawSheet(fill: Fill, { x, y, w, h }: Rect, isStory: boolean): void {
  fill(x + 2, y + 3, w + 1, h, INK);
  fill(x - 1, y, w + 2, h, INK);
  fill(x, y - 1, w, h + 2, INK);
  fill(x, y, w, h, PAPER);
  for (let i = 0; i < (w * h) / 500; i++) {
    const [dx, dy] = [Math.floor(noise(i, w) * (w - 9)), Math.floor(noise(h, i) * (h - 6))];
    fill(x + 3 + dx, y + 3 + dy, 1 + Math.floor(noise(i) * 3), 1, '#d3c1ad');
  }
  fill(x, y + h - 2, w, 2, '#d3c1ad');
  fill(x + w - 1, y, 1, h, '#d3c1ad');
  if (!isStory) return;
  fill(x, y, w, 3, '#2a1f33');
  fill(x, y + h - 3, w, 3, '#2a1f33');
  fill(x, y, 3, h, '#2a1f33');
  fill(x + w - 3, y, 3, h, '#2a1f33');
}

/** What holds a sheet up, its middle at `x`, `y`. */
export function drawNail(fill: Fill, x: number, y: number): void {
  fill(x - 2, y - 2, 5, 5, INK);
  fill(x - 1, y - 1, 3, 3, '#8b9ab1');
  fill(x - 1, y - 1, 2, 1, '#d9e0e4');
}

/** A red stamp over a sheet that is paid for, its middle at `x`. */
export function drawStamp(fill: Fill, x: number, y: number, text: string): void {
  const w = textWidth(text, true) + 12;
  const left = Math.round(x - w / 2);
  const red = '#c02226';
  fill(left - 1, y - 1, w + 2, 21, PAPER);
  fill(left, y, w, 2, red);
  fill(left, y + 17, w, 2, red);
  fill(left, y, 2, 19, red);
  fill(left + w - 2, y, 2, 19, red);
  drawText(fill, text, left + 6, y + 6, red, { bold: true });
}
