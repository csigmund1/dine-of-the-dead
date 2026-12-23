import type { PageNumber } from '../../artUrls';
import type { ShelfBook } from '../../../sim/cookbook';

/**
 * The paper in each book. A leaf is one sheet: leaf k is the right page of spread k - 1 and, turned
 * over, the left page of spread k, so a torn corner is torn on both sides. Worn to suit the book:
 * the sweets are cleanest, the butcher's has some blood, the witch's is in the worst state.
 */
const LEAVES: Record<ShelfBook['id'], readonly [PageNumber, ...PageNumber[]]> = {
  graveyardGrill: [2, 1, 4, 3],
  deadOfMorning: [8, 12, 1, 7],
  sweetRotSweets: [7, 9, 8, 12],
  butchersCrypt: [11, 10, 5, 3],
  witchsCauldron: [4, 6, 3, 2],
  gutNoodleHouse: [8, 2, 1, 6],
  necronomicuisine: [3, 4, 6, 11],
};

/** A side of the open book. */
export type Side = 'left' | 'right';

/** The leaf that is a spread's page on `side`, and the spread a leaf's page on `side` is part of. */
export const leafOf = (spread: number, side: Side): number =>
  side === 'right' ? spread + 1 : spread;
export const spreadOf = (leaf: number, side: Side): number => (side === 'right' ? leaf - 1 : leaf);

/** The paper of a leaf; the leaves at either end of a book are blank and whole. */
export function paperOf(book: ShelfBook['id'], leaf: number, spreads: number): PageNumber | 'end' {
  if (leaf < 0 || leaf > spreads) return 'end';
  const leaves = LEAVES[book];
  return leaves[leaf % leaves.length] ?? leaves[0];
}

/** The leaves lying under a spread's page on `side`, from the top down to the blank end leaf. */
export function leavesUnder(spread: number, side: Side, spreads: number): number[] {
  const top = leafOf(spread, side);
  return side === 'right'
    ? Array.from({ length: spreads + 1 - top }, (_, i) => top + 1 + i)
    : Array.from({ length: top + 1 }, (_, i) => top - 1 - i);
}
