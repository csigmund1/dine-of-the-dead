import { drawText, wrapText } from '../shelf/font';
import type { Fill } from '../shelf/pixels';
import type { ShopLayout } from './layout';
import type { ShopMotion } from './shopMotion';

/** Where the merchant's words go on his note, and how many lines of them there is room for. */
export function noteLines({ note }: Pick<ShopLayout, 'note'>) {
  const low = note.h < 40;
  const [top, step] = [low ? 12 : 16, low ? 9 : 10];
  return { low, top, step, w: note.w - 12, most: Math.floor((note.h - top - 1) / step) };
}

/** What is being said, as far as it has been said. */
export function drawSpeech(
  fill: Fill,
  { words, spoken }: Pick<ShopMotion, 'words' | 'spoken'>,
  x: number,
  y: number,
  w: number,
  color: string,
  step = 10,
): void {
  let left = Math.floor(spoken);
  wrapText(words, w).forEach((line, i) => {
    if (left > 0) drawText(fill, line.slice(0, left), x, y + i * step, color);
    left -= line.length + 1;
  });
}
