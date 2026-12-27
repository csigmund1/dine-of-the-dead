import { describe, expect, it } from 'vitest';
import type { ShelfBook } from '../../../sim/cookbook';
import { aboutBook, learnedIn, spokenName, titleText } from './bookWords';

const grill: ShelfBook = { id: 'graveyardGrill', result: 'owned', learned: 3 };
const parcel: ShelfBook = { id: 'deadOfMorning', result: 'ok', learned: 0 };
const secret: ShelfBook = { id: 'necronomicuisine', result: 'secret', learned: 2 };

describe('what the bookcase says', () => {
  it('says when it cooks on the stove the player tapped', () => {
    expect(titleText(false)).toBe('Choose a cookbook');
    expect(titleText(true)).toBe('Cook on this stove');
  });

  it('says what a book is about and how much of it is learned', () => {
    expect(aboutBook(grill)).toEqual(['Burgers and fast food', '3 of 11 learned']);
    expect(aboutBook(secret)).toEqual(['Secret dishes', '2 of 10 found']);
  });

  it('never names the book in a parcel', () => {
    expect(spokenName(parcel)).toBe('the parcel');
    expect(aboutBook(parcel)).toEqual(['A new cookbook', '10 dishes']);
    expect(aboutBook({ ...parcel, result: 'notEnoughCoins' })[1]).toBe('Not enough coins yet');
  });

  it('counts dishes learned without the secret ones', () => {
    expect(learnedIn([grill, parcel, secret])).toBe(3);
  });
});
