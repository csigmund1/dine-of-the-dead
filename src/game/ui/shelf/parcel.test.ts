import { describe, expect, it } from 'vitest';
import type { ShelfBook } from '../../../sim/cookbook';
import { booksOnHud } from './parcel';

const book = (id: ShelfBook['id'], result: ShelfBook['result']): ShelfBook => ({
  id,
  result,
  learned: 0,
});
const grill = book('graveyardGrill', 'owned');

describe('the books on the HUD', () => {
  it('are those owned, the secret book too, and no parcel when nothing is on sale', () => {
    const shelf = [grill, book('necronomicuisine', 'secret')];
    expect(booksOnHud(shelf, new Set())).toEqual({
      books: ['graveyardGrill', 'necronomicuisine'],
      parcel: null,
    });
  });

  it('have one parcel: a new one first, affordable or not', () => {
    const shelf = [grill, book('deadOfMorning', 'ok'), book('sweetRotSweets', 'notEnoughCoins')];
    expect(booksOnHud(shelf, new Set()).parcel).toEqual({ book: 'deadOfMorning', isNew: true });
    expect(booksOnHud(shelf, new Set(['deadOfMorning'])).parcel).toEqual({
      book: 'sweetRotSweets',
      isNew: true,
    });
    expect(booksOnHud(shelf, new Set(['deadOfMorning', 'sweetRotSweets'])).parcel).toEqual({
      book: 'deadOfMorning',
      isNew: false,
    });
  });
});
