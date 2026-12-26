import { describe, expect, it } from 'vitest';
import { Spreads, tabOf, type Spread } from './spreads';

const book = new Spreads(13, 8);
const photos = (n: number): Spread => ({ kind: 'photos', n });
const guest = (i: number): Spread => ({ kind: 'guest', i });

describe('the order of the scrapbook', () => {
  it('has the photos, every zombie, stats and settings', () => {
    expect(book.photos).toBe(2);
    expect(book.all).toHaveLength(2 + 13 + 2);
    expect(book.all.map(tabOf).slice(-3)).toEqual(['zombies', 'stats', 'settings']);
  });

  it('lets the arrows run on from the last photos to the first zombie, and stop at either end', () => {
    expect(book.beside(photos(0), -1)).toBeNull();
    expect(book.beside(photos(1), 1)).toEqual(guest(0));
    expect(book.beside(guest(0), -1)).toEqual(photos(1));
    expect(book.beside(guest(12), 1)).toBeNull();
    expect(book.beside({ kind: 'stats' }, 1)).toBeNull();
  });

  it('goes back to the photos a zombie is among', () => {
    expect(book.photosWith(7)).toEqual(photos(0));
    expect(book.photosWith(8)).toEqual(photos(1));
  });

  it('keeps to photos there are when the window changes', () => {
    expect(new Spreads(13, 8).nearest(photos(2))).toEqual(photos(1));
    expect(book.nearest(guest(12))).toEqual(guest(12));
  });
});

describe('turning to a page', () => {
  it('turns one page to the one beside it', () => {
    expect(book.path(guest(3), guest(4), false)).toEqual([guest(3), guest(4)]);
  });

  it('flips three to six pages to a zombie, more for one further back', () => {
    const turns = (i: number) => book.path(photos(0), guest(i), true).length - 1;
    expect([0, 1, 2, 4, 12].map(turns)).toEqual([3, 3, 4, 6, 6]);
  });

  it.each([
    [photos(1), guest(0)],
    [photos(0), guest(12)],
    [guest(12), photos(1)],
    [guest(5), { kind: 'settings' } as const],
  ])('starts at one and ends at the other, showing neither twice', (from, to) => {
    const path = book.path(from, to, true);
    expect(path[0]).toEqual(from);
    expect(path.at(-1)).toEqual(to);
    for (const between of path.slice(1, -1)) {
      expect(between).not.toEqual(from);
      expect(between).not.toEqual(to);
    }
  });
});
