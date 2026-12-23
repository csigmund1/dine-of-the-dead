import type { ShelfBook } from '../../../sim/cookbook';
import type { BookId } from '../../../sim/books';
import { draw, INK, PAPER, type Pixels } from './pixels';

/** The cookbooks as they stand on the HUD's shelf, and a new one still in its brown paper. */

type BookIdOnShelf = ShelfBook['id'];
type Paint = Parameters<typeof draw>[2] extends (fill: infer F) => void ? F : never;

const HEIGHT = 35;
/** Rows above a spine where the tops of the pages show. */
const PAGES = 4;

interface Spine {
  width: number;
  rim: string;
  base: string;
  light: string;
  /** Where its cover is sewn on. */
  seam: string;
  stitch: string;
}

/** Each book in its cover's colours, as thick as it is on the bookcase. */
const SPINES: Record<BookIdOnShelf, Spine> = {
  graveyardGrill: spine(8, '#1f3324', '#4f7f7a', '#8b9ab1', '#35552f', '#888373'),
  deadOfMorning: spine(6, '#5a2412', '#945124', '#f5a947', '#3b2418', '#888373'),
  sweetRotSweets: spine(5, '#6b4473', '#eb9cb4', '#e8e4d7', '#9a6a9e', '#eb9cb4'),
  butchersCrypt: spine(10, '#2a1f33', '#5c1420', '#9e2834', '#1d1b1f', '#888373'),
  witchsCauldron: spine(8, '#2a1f33', '#47304f', '#6b4473', '#2a1f33', '#888373'),
  gutNoodleHouse: spine(6, '#191c37', '#373e5d', '#455f87', '#191c37', '#373e5d'),
  necronomicuisine: spine(8, '#0e0b14', '#3a3632', '#667077', '#1d1b1f', '#888373'),
};

function spine(
  width: number,
  rim: string,
  base: string,
  light: string,
  seam: string,
  stitch: string,
): Spine {
  return { width, rim, base, light, seam, stitch };
}

/** The mark that tells a book apart: its emblem, title and trim. `m` is its middle column. */
const MARKS: Record<BookIdOnShelf, (fill: Paint, w: number, m: number) => void> = {
  graveyardGrill(fill, w) {
    fill(1, 14, w - 2, 15, INK);
    fill(1, 15, w - 2, 13, '#b98550');
    fill(1, 15, w - 2, 1, '#d3c1ad');
    title(fill, 4, '#35552f');
    title(fill, 2, '#35552f', 18);
    fill(1, 8, w - 3, 3, '#de7d53');
    fill(1, 9, w - 3, 1, '#d8504a');
  },
  deadOfMorning(fill, _w, m) {
    title(fill, m + 1, '#5c1420');
    fill(1, 8, 4, 3, '#f3f6ef');
    fill(2, 9, 2, 1, '#f5a947');
  },
  sweetRotSweets(fill, w, m) {
    fill(0, 7, w - 1, 5, '#5c1420');
    fill(1, 8, 3, 3, '#8aaa4a');
    fill(2, 9, 1, 1, PAPER);
    fill(0, 30, w - 1, 2, '#5c1420');
    title(fill, m, '#5c1420');
  },
  butchersCrypt(fill, _w, m) {
    title(fill, m + 1, '#fde3a0');
    title(fill, m - 1, '#fde3a0', 18);
    fill(2, 8, 5, 3, '#8b9ab1');
    fill(2, 8, 5, 1, '#d9e0e4');
    fill(7, 8, 1, 1, '#8a5a32');
    for (const y of [4, HEIGHT - 4]) {
      fill(0, y, 3, 3, '#595347');
      fill(0, y, 3, 1, '#888373');
    }
  },
  witchsCauldron(fill, _w, m) {
    title(fill, m + 1, '#8aaa4a');
    title(fill, m - 1, '#de7d53', 18);
    fill(2, 4, 3, 1, '#9a6a9e');
    fill(3, 5, 1, 3, '#9a6a9e');
    fill(2, 11, 4, 2, INK);
    fill(2, 10, 4, 1, '#8aaa4a');
  },
  gutNoodleHouse(fill, w, m) {
    fill(0, 7, w - 1, 7, '#191c37');
    fill(1, 8, 4, 1, '#f0cf4e');
    fill(1, 9, 4, 1, PAPER);
    fill(2, 10, 2, 1, PAPER);
    fill(1, 4, 1, 4, '#8aaa4a');
    fill(2, 4, 1, 2, '#8aaa4a');
    title(fill, m, '#fde3a0');
    fill(0, 31, w - 1, 2, '#191c37');
  },
  necronomicuisine(fill, w, m) {
    title(fill, m, '#9a6a9e');
    // An eye, watching, between iron straps.
    fill(1, 9, 5, 3, '#e8e4d7');
    fill(3, 9, 2, 3, '#8aaa4a');
    fill(3, 10, 1, 1, INK);
    fill(0, 14, w, 1, '#6c7992');
    fill(0, 29, w, 1, '#6c7992');
  },
};

function title(fill: Paint, x: number, color: string, y = 17): void {
  fill(x, y, 1, 4, color);
  fill(x, y + 5, 1, 5, color);
}

function bookPixels(id: BookIdOnShelf): Pixels {
  const { width: w, rim, base, light, seam, stitch } = SPINES[id];
  return draw(w, HEIGHT, (fill) => {
    fill(0, 1, w, PAGES - 1, seam);
    fill(1, 1, w - 2, 1, '#888373');
    fill(1, 2, w - 2, 1, '#d3c1ad');
    fill(1, 3, w - 2, 1, '#a7a5a3');
    fill(0, PAGES, w, HEIGHT - PAGES, base);
    fill(0, PAGES, 1, HEIGHT - PAGES, rim);
    fill(w > 7 ? 2 : 1, PAGES + 1, 1, HEIGHT - 7, light);
    fill(w - 1, PAGES, 1, HEIGHT - PAGES, seam);
    fill(0, HEIGHT - 1, w, 1, rim);
    for (let y = 7; y < HEIGHT - 2; y += 4) fill(w - 1, y, 1, 1, stitch);
    MARKS[id](fill, w, Math.floor((w - 1) / 2));
  });
}

/** Every book as it stands on the shelf, without its outline. */
export const BOOK_PIXELS = Object.fromEntries(
  (Object.keys(SPINES) as BookIdOnShelf[]).map((id) => [id, bookPixels(id)]),
) as Record<BookIdOnShelf, Pixels>;

/** A book on sale: a brown paper parcel, as tall as the books and a little thicker than its book. */
export function parcelPixels(id: BookId): Pixels {
  const w = Math.max(9, SPINES[id].width + 1);
  const m = w >> 1;
  return draw(w, HEIGHT, (fill) => {
    fill(0, 0, w, HEIGHT, '#8a5a32');
    fill(0, 0, w, 1, '#b98550');
    fill(0, 0, 1, HEIGHT - 1, '#b98550');
    fill(w - 2, 1, 2, HEIGHT - 1, '#5e3a22');
    fill(0, HEIGHT - 1, w, 1, '#5e3a22');
    fill(m, 0, 1, HEIGHT, PAPER); // the string, tied in a bow
    fill(0, 10, w, 1, PAPER);
    fill(m - 2, 8, 2, 2, PAPER);
    fill(m + 1, 8, 2, 2, PAPER);
    fill(1, 18, w - 2, 9, PAPER); // the label
    fill(1, 26, w - 2, 1, '#d3c1ad');
    for (const [y, short] of [
      [20, 4],
      [22, 5],
      [24, 4],
    ] as const)
      fill(2, y, w - short, 1, '#888373');
  });
}
