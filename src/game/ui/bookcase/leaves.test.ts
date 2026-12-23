import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { BOOK_IDS } from '../../../sim/books';
import { PAGE_NUMBERS } from '../../artUrls';
import { leafOf, leavesUnder, paperOf, spreadOf } from './leaves';

const alphaOf = (name: string): boolean[] => {
  const file = join(import.meta.dirname, '../../../../public/assets/bookcase', `${name}.png`);
  const { data } = PNG.sync.read(readFileSync(file));
  return Array.from({ length: data.length / 4 }, (_, i) => data[4 * i + 3] === 255);
};

describe('the leaves of a book', () => {
  it('have the page on their back when turned over', () => {
    expect(leafOf(0, 'right')).toBe(1);
    expect(leafOf(1, 'left')).toBe(1); // the same leaf, turned
    for (const side of ['left', 'right'] as const)
      for (const spread of [0, 1, 2]) expect(spreadOf(leafOf(spread, side), side)).toBe(spread);
  });

  it('lie on one another down to a blank end leaf on either side', () => {
    expect(leavesUnder(0, 'right', 3)).toEqual([2, 3, 4]);
    expect(leavesUnder(2, 'right', 3)).toEqual([4]);
    expect(leavesUnder(0, 'left', 3)).toEqual([-1]);
    expect(leavesUnder(2, 'left', 3)).toEqual([1, 0, -1]);
    for (const book of [...BOOK_IDS, 'necronomicuisine'] as const)
      for (const spread of [0, 1, 2])
        for (const side of ['left', 'right'] as const) {
          const lowest = leavesUnder(spread, side, 3).at(-1)!;
          expect(paperOf(book, lowest, 3)).toBe('end');
          expect(paperOf(book, leafOf(spread, side), 3)).not.toBe('end');
        }
  });

  it('end in paper without a hole, so no tear ever shows the cover', () => {
    expect(alphaOf('page-end').every(Boolean)).toBe(true);
    expect(PAGE_NUMBERS.some((n) => !alphaOf(`page-${n}`).every(Boolean))).toBe(true);
  });
});
