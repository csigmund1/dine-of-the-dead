import { clamp } from '../easing';
import type { Rect } from '../shelf/pixels';

/**
 * Where the bookcase stands and how big its pixels are, for any screen. All sizes are art pixels
 * unless they say otherwise. A wide screen has one shelf with the stand at its right; an upright
 * phone has two, the stand on the lower one.
 */

/** The height of a book, spine or cover. */
export const BOOK_HEIGHT = 114;
export const CROWN = 24;
/** How far the stand holds a book's foot above the shelf. */
export const SEAT = 19;
/** From the top of a shelf's front edge back to where books stand. */
const STAND_BACK = 6;
/** From the crown down to the shelf: a book on the stand, and some air. */
const ROOM = 143;
/** The same over a shelf that only holds spines. */
const LEAST_ROOM = 124;
const WIDEST = 346;
/** What the stand and the book on it take of a shelf's width. */
const STAND_WIDTH = 108;
const BOOKEND_WIDTH = 12;
const MOST_ON_TOP = 5;
/** The crown is this much wider than the case, on either side. */
export const OVERHANG = 5;

export interface CaseLayout {
  /** Screen pixels to one art pixel. */
  scale: number;
  /** The screen, in art pixels. */
  screen: { w: number; h: number };
  /** One shelf, on a screen wider than it is tall. */
  wide: boolean;
  /** No room for more than the case: it fills the screen's height. */
  tight: boolean;
  /** The case, without its crown's overhang. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The board under the lowest shelf. */
  plinth: number;
  post: number;
  /** The front edge of each shelf, from the top. */
  shelves: number[];
  /** The middle of the stand. */
  standX: number;
  /** Each book's place, in the order given. */
  books: BookPlace[];
  /** Where a bookend stands: the shelf and its left edge. */
  bookends: { x: number; shelf: number }[];
  /** The open book. On an upright phone only its right half is on screen. */
  open: Rect;
}

export interface BookPlace {
  x: number;
  w: number;
  shelf: number;
  /** Whether a book stands to the left and to the right of it. */
  between: { left: boolean; right: boolean };
}

/** `spines` is how thick each book is. The size of the case does not depend on them. */
export function caseLayout(
  screenW: number,
  screenH: number,
  spines: readonly number[] = [],
): CaseLayout {
  const wide = screenW > screenH;
  const scale = Math.max(
    2,
    wide
      ? Math.min(Math.floor(screenW / 420), Math.floor(screenH / 195))
      : Math.min(Math.floor(screenW / 190), Math.floor(screenH / 400)),
  );
  const screen = { w: Math.ceil(screenW / scale), h: Math.ceil(screenH / scale) };
  const w = Math.min(WIDEST, screen.w - 12);
  const x = Math.round((screen.w - w) / 2);
  const tight = wide && screen.h < CROWN + ROOM + 39;
  const post = wide ? 11 : 7;

  let h: number, plinth: number, shelves: number[];
  if (wide) {
    plinth = tight ? Math.max(8, screen.h - CROWN - ROOM - 5) : 39;
    h = tight ? screen.h : CROWN + ROOM + 39;
    shelves = [CROWN + ROOM];
  } else {
    const spare = screen.h - (CROWN + 2 * ROOM + 12 + 44);
    plinth = clamp(44 + spare, 16, 44);
    const top = clamp(ROOM + spare + 44 - plinth, LEAST_ROOM, ROOM);
    h = CROWN + top + 12 + ROOM + plinth;
    shelves = [CROWN + top, CROWN + top + 12 + ROOM];
  }
  const y = Math.max(0, Math.round((screen.h - h) / 2));
  shelves = shelves.map((shelf) => y + shelf);

  const inside = { x: x + post, w: w - 2 * post };
  const books: BookPlace[] = [];
  const bookends: CaseLayout['bookends'] = [];
  for (const [row, shelf] of rowsOf(spines, wide, inside.w).map(
    (row, i) => [row, shelves[i] ?? y] as const,
  )) {
    const total = row.reduce((sum, spine) => sum + spine + 1, wide ? BOOKEND_WIDTH : 0);
    const standHere = shelf === shelves.at(-1);
    const space = inside.w - (standHere ? STAND_WIDTH : 0);
    let left = inside.x + Math.max(wide ? 4 : 1, Math.round((space - total) / 2));
    row.forEach((spine, i) => {
      books.push({
        x: left,
        w: spine,
        shelf,
        between: { left: i > 0, right: i < row.length - 1 },
      });
      left += spine + 1;
    });
    if (wide) bookends.push({ x: left + 1, shelf });
  }
  return {
    scale,
    screen,
    wide,
    tight,
    x,
    y,
    w,
    h,
    plinth,
    post,
    shelves,
    standX: x + w - post - 57,
    books,
    bookends,
    open: openRect(screen, { wide, tight, h, scale }),
  };
}

/** The books on each shelf: all on the only one, or as many on top as fit (five at most). */
function rowsOf(spines: readonly number[], wide: boolean, width: number): number[][] {
  if (wide) return [[...spines]];
  let taken = 0;
  let used = 0;
  for (const spine of spines.slice(0, MOST_ON_TOP)) {
    if (used + spine + 1 > width) break;
    used += spine + 1;
    taken++;
  }
  return [spines.slice(0, taken), spines.slice(taken)];
}

function openRect(
  screen: CaseLayout['screen'],
  { wide, tight, h, scale }: Pick<CaseLayout, 'wide' | 'tight' | 'h' | 'scale'>,
): Rect {
  const w = wide
    ? Math.min(screen.w - 14, tight ? 408 : scale > 2 ? 344 : 372)
    : 2 * (screen.w - 14);
  const tall = wide ? Math.min(screen.h - 16, h - 8) : Math.min(screen.h - 24, 372);
  return {
    x: wide ? Math.round((screen.w - w) / 2) : 9 - w / 2,
    y: Math.round((screen.h - tall) / 2),
    w: 2 * Math.floor(w / 2),
    h: tall,
  };
}

/** Where a book's foot is when it stands on a shelf, or on the stand on it. */
export const footOnShelf = (shelf: number): number => shelf - STAND_BACK;
export const footOnStand = (shelf: number): number => shelf - 3 - SEAT;

/** The case and its crown, in art pixels, cut off at the edge of the screen. */
export function caseRect({ x, y, w, h, screen }: CaseLayout): Rect {
  const left = x - OVERHANG;
  return { x: left, y, w: w + 2 * OVERHANG, h: Math.min(h, screen.h - y) };
}

/** Where the bookcase is in screen pixels: other big windows (the brain) take the same place. */
export function casePlace(screenW: number, screenH: number): Rect {
  const layout = caseLayout(screenW, screenH);
  const { x, y, w, h } = caseRect(layout);
  const { scale } = layout;
  return { x: x * scale, y: y * scale, w: w * scale, h: h * scale };
}
