import { wrapText } from '../shelf/font';
import type { Rect } from '../shelf/pixels';
import type { ScrapbookLayout } from './layout';

/** Where the lines about a zombie are on its page: a sentence, its favorite, how often it came. */
export interface DetailLines {
  left: number;
  width: number;
  about: { y: number; lines: string[] };
  /** The dashed lines between the three. */
  rules: [number, number];
  favorite: number;
  dishTop: number;
  /** The words beside a picture. */
  beside: number;
  dishWidth: number;
  dish: string[];
  cameIn: number;
  /** Where the last line ends. */
  foot: number;
}

/** From one line to the next. */
export const LINE = 10;
const DISH = 49;

export function detailLines(
  { single, tight, photo }: Pick<ScrapbookLayout, 'single' | 'tight' | 'photo'>,
  page: Rect,
  sentence: string,
  dishName: string,
): DetailLines {
  const left = page.x + 8;
  const width = page.w - 16;
  const air = single || tight || page.h < 190 ? 5 : 11;
  const beside = left + 54;
  const lines = wrapText(sentence, width);
  const top = page.y + (single ? 26 + photo.h + 11 : 28);
  const first = top + LINE * lines.length + air;
  const favorite = first + air + 1;
  const dishTop = favorite + (single ? 3 : 7);
  const second = dishTop + DISH + air;
  const cameIn = second + air + 1;
  return {
    left,
    width,
    about: { y: top, lines },
    rules: [first, second],
    favorite,
    dishTop,
    beside,
    dishWidth: width - 54,
    dish: wrapText(dishName, width - 54, true),
    cameIn,
    foot: cameIn + 8,
  };
}
