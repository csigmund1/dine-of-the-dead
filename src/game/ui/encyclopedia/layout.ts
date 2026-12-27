import { clamp } from '../easing';
import { noise } from '../noise';
import { textWidth } from '../shelf/font';
import type { Rect } from '../shelf/pixels';
import { caseLayout, coverRect } from '../bookcase/layout';
import type { Side } from '../bookcase/leaves';
import type { Tab } from './spreads';

/** Where everything in the scrapbook is, in its own pixels, for any window. No drawing. */

export const TABS: readonly { id: Tab; name: string }[] = [
  { id: 'zombies', name: 'Zombies' },
  { id: 'stats', name: 'Stats' },
  { id: 'settings', name: 'Settings' },
];

const COLUMNS = 2;
/** The room above a page's photos and below them, and beside them. */
const HEAD = 23;
const FOOT = 15;
const SIDE = 6;
/** How far the open tab reaches above the cover. */
const TAB_RISE = 16;
/** The room for the arrows and Close under the pages of an upright window. */
const UNDER = 38;
/** The least height of a photo with its name in the upright layout. */
const ROW = 62;

export interface ScrapbookLayout {
  /** Screen pixels to one of these. */
  scale: number;
  screen: { w: number; h: number };
  /** An upright window has room for one page: the right-hand one. */
  single: boolean;
  /** A phone on its side: everything is closer together. */
  tight: boolean;
  page: { w: number; h: number };
  /** Where the pages meet, and their top. */
  spine: number;
  top: number;
  /** How far the cover reaches past the pages. */
  rim: number;
  tabs: Rect[];
  /** The middles and tops of the tags. */
  close: { x: number; y: number };
  arrows: { left: number; right: number; y: number; w: number };
  /** Rows of photos on a page. */
  rows: number;
  /** The photo on a zombie's own page: its height, and how much of that is below the picture. */
  photo: { h: number; foot: number };
}

/** The scrapbook, its tabs included, takes the same place as the cookbook lying open. */
export function scrapbookLayout(width: number, height: number): ScrapbookLayout {
  const { scale, screen, wide, tight, open } = caseLayout(width, height);
  const cover = coverRect(open);
  const single = !wide;
  const rim = single || tight ? 5 : 9;
  const top = cover.y + TAB_RISE + rim;
  const spine = single ? 5 : open.x + open.w / 2;
  const page = {
    w: cover.x + cover.w - rim - spine,
    h: cover.y + cover.h - top - (single ? UNDER : rim),
  };
  const edge = single ? spine : spine - page.w;
  const foot = top + page.h + 12;
  let x = edge + (single ? 4 : 8);
  const tabs = TABS.map(({ name }) => {
    const tab = { x, y: top - 14 - rim, w: textWidth(name, true) + (single ? 8 : 14), h: 17 };
    x += tab.w + 3;
    return tab;
  });
  return {
    scale,
    screen,
    single,
    tight,
    page,
    spine,
    top,
    rim,
    tabs,
    close: single
      ? { x: Math.round(screen.w / 2), y: foot + 6 }
      : { x: spine + page.w - 22, y: top - 13 - rim },
    arrows: single
      ? { left: 20, right: screen.w - 20, y: foot, w: 20 }
      : {
          left: open.x + (tight ? 1 : -7),
          right: open.x + open.w + (tight ? -1 : 7),
          y: top + (page.h >> 1) - 13,
          w: tight ? 14 : 20,
        },
    rows: single ? Math.min(4, Math.floor((page.h - HEAD - FOOT) / ROW)) : 2,
    photo: single
      ? { h: Math.min(138, page.h - 156), foot: 19 }
      : { h: page.h - 36, foot: tight ? 19 : 28 },
  };
}

/** How many photos an opening of the book holds. */
export const photosPerSpread = ({ single, rows }: ScrapbookLayout): number =>
  COLUMNS * rows * (single ? 1 : 2);

export const pageRect = ({ spine, top, page }: ScrapbookLayout, side: Side): Rect => ({
  x: side === 'left' ? spine - page.w : spine,
  y: top,
  ...page,
});

/** The room under the picture of a small photo, for its number. */
export const NUMBER_ROOM = 14;

export interface PhotoPlace {
  /** The zombie's place in the list, from 0. */
  i: number;
  /** All of its room, which can be pressed: the photo and its name. */
  cell: Rect;
  /** The photo's card. Each is stuck in a little askew of the others. */
  card: Rect;
}

/** The photos on one page of opening `n`; `page` is where the page is. */
export function photoPlaces(
  layout: ScrapbookLayout,
  guests: number,
  n: number,
  side: Side,
  page: Rect,
): PhotoPlace[] {
  const onPage = COLUMNS * layout.rows;
  const first = n * photosPerSpread(layout) + (!layout.single && side === 'right' ? onPage : 0);
  const w = Math.floor((page.w - 2 * SIDE) / COLUMNS);
  const h = Math.floor((page.h - HEAD - FOOT) / layout.rows);
  return Array.from({ length: Math.max(0, Math.min(onPage, guests - first)) }, (_, k) => {
    const i = first + k;
    const cell = {
      x: page.x + SIDE + (k % COLUMNS) * w,
      y: page.y + HEAD + Math.floor(k / COLUMNS) * h,
      w,
      h,
    };
    const wide = Math.min(w - 10, 72);
    const card = {
      x: Math.round(cell.x + (w - wide) / 2) + Math.round(noise(i, 5) * 4 - 2),
      y: cell.y + 3 + Math.round(noise(i, 8) * 2),
      w: wide,
      h: h - 19,
    };
    return { i, cell, card };
  });
}

/** The name under a small photo: "The Wandering Chef" loses its "The" where that is too wide. */
export const captionOf = (name: string, { w }: Rect): string =>
  textWidth(name) > w ? name.replace(/^The /, '') : name;

/** The right end of the return arrow's tag, from the page's left edge. */
export const RETURN_ROOM = 34;

/** Where words centred on `middle` start: moved over if they would leave the page or its `left`. */
export function startOf(wide: number, middle: number, { x, w }: Rect, left = SIDE): number {
  return clamp(Math.round(middle - wide / 2), x + left, Math.max(x + left, x + w - SIDE - wide));
}
