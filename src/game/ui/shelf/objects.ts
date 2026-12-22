import type { ShelfBook } from '../../../sim/cookbook';
import { draw, type Pixels } from './pixels';

/** The shelf objects drawn in code: a spine per cookbook, a bookend and a loose coin. */

interface Spine {
  width: number;
  height: number;
  light: string;
  base: string;
  shade: string;
  dark: string;
  /** Its title marks. */
  title: string;
}

/** Each book in its cover's colours (public/assets/cookbooks). */
const SPINES: Record<ShelfBook['id'], Spine> = {
  graveyardGrill: spine(8, 33, '#8b9ab1', '#4f7f7a', '#35552f', '#1f3324', '#d3c1ad'),
  deadOfMorning: spine(7, 29, '#de7d53', '#b55c32', '#945124', '#5a2412', '#5c1420'),
  sweetRotSweets: spine(6, 31, '#e8e4d7', '#eb9cb4', '#9a6a9e', '#6b4473', '#9e2834'),
  butchersCrypt: spine(8, 32, '#d8504a', '#9e2834', '#5c1420', '#3b2418', '#fde3a0'),
  witchsCauldron: spine(7, 28, '#9a6a9e', '#6b4473', '#47304f', '#2a1f33', '#8aaa4a'),
  gutNoodleHouse: spine(6, 31, '#779abd', '#455f87', '#373e5d', '#191c37', '#fde3a0'),
  necronomicuisine: spine(6, 34, '#595347', '#3a3632', '#1d1b1f', '#1d1b1f', '#8aaa4a'),
};

function spine(
  width: number,
  height: number,
  light: string,
  base: string,
  shade: string,
  dark: string,
  title: string,
): Spine {
  return { width, height, light, base, shade, dark, title };
}

/** Rows above the spine where the tops of the pages show. */
const PAGES = 4;

function bookPixels(id: ShelfBook['id']): Pixels {
  const { width: w, height: h, light, base, shade, dark, title } = SPINES[id];
  return draw(w, h + PAGES, (fill) => {
    fill(0, 1, w, 3, shade);
    fill(1, 1, w - 2, 1, '#888373');
    fill(1, 2, w - 2, 1, '#d3c1ad');
    fill(1, 3, w - 2, 1, '#a7a5a3');
    const top = PAGES;
    fill(0, top, w, h, base);
    fill(0, top, w, 1, light);
    fill(0, top + 1, 1, h - 2, light);
    fill(w - 2, top + 1, 1, h - 1, shade);
    fill(w - 1, top + 1, 1, h - 1, dark);
    fill(0, top + h - 1, w, 1, dark);
    for (const y of [top + 4, top + h - 7]) {
      fill(0, y, w - 1, 1, light);
      fill(0, y + 1, w, 1, dark);
    }
    if (id === 'necronomicuisine') {
      // An eye, watching.
      fill(1, top + 11, 4, 5, title);
      for (const [x, y] of [
        [1, 11],
        [4, 11],
        [1, 15],
        [4, 15],
      ] as const)
        fill(x, top + y, 1, 1, base);
      fill(2, top + 12, 1, 3, '#1f3324');
      fill(2, top + 20, 2, 2, '#d3c1ad');
      return;
    }
    const wide = w > 6;
    const middle = Math.floor((w - 3) / 2);
    fill(middle, top + 9, wide ? 2 : 1, 3, title);
    fill(middle + (wide ? 1 : 0), top + 13, wide ? 2 : 1, 2, title);
    fill(middle, top + 16, wide ? 2 : 1, 4, title);
    // One mark of wear each.
    if (id === 'graveyardGrill') {
      fill(0, h, 1, 2, dark);
      fill(2, top + 1, 2, 1, dark);
    }
    if (id === 'butchersCrypt') fill(1, top + 1, 1, 2, '#d3c1ad');
    if (id === 'witchsCauldron') {
      fill(2, top, 1, 3, title);
      fill(3, top, 1, 1, title);
    }
  });
}

/** Every book as it stands on the shelf, without its outline. */
export const BOOK_PIXELS = Object.fromEntries(
  (Object.keys(SPINES) as ShelfBook['id'][]).map((id) => [id, bookPixels(id)]),
) as Record<ShelfBook['id'], Pixels>;

/** Holds up a short row of books. */
export const BOOKEND: Pixels = draw(9, 20, (fill) => {
  fill(0, 3, 3, 17, '#4c545d');
  fill(0, 0, 3, 3, '#8b9ab1');
  fill(0, 3, 1, 17, '#6c7992');
  fill(2, 4, 1, 14, '#272f3b');
  fill(3, 15, 6, 4, '#6c7992');
  fill(3, 15, 6, 1, '#8b9ab1');
  fill(3, 19, 6, 1, '#272f3b');
  fill(6, 17, 1, 1, '#a2401c');
});

/** A coin lying beside the stack. */
export const LOOSE_COIN: Pixels = draw(13, 6, (fill) => {
  const oval = (y: number, color: string) =>
    [
      [4, 6],
      [2, 10],
      [1, 12],
      [2, 10],
      [4, 6],
    ].forEach(([x = 0, w = 0], j) => fill(x, y + j, w, 1, color));
  oval(1, '#945124');
  oval(0, '#f5a947');
  fill(3, 1, 5, 1, '#f0cf4e');
  fill(3, 0, 6, 1, '#fde3a0');
});
