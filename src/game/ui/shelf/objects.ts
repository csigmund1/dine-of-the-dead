import { draw, type Pixels } from './pixels';

/** The shelf objects drawn in code: a bookend and a loose coin. The books are in spines.ts. */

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
