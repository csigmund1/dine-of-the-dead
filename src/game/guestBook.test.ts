import { describe, expect, it } from 'vitest';
import type { CustomerKind } from '../sim/vips';
import { GuestBook } from './guestBook';
import { CUSTOMER_SPRITES, customerSprite, ZOMBIE_SPRITES } from './pose';
import { ZOMBIE_ENTRIES } from './zombieEntries';

const NOTHING_KNOWN = { knownRecipes: [], discoveredDishes: [] };
const visitor = (id: number, doorMs: number, kind: CustomerKind = 'normal') => ({
  id,
  doorMs,
  kind,
});
/** A guest book that has seen the empty diner. */
function openedBook() {
  const book = new GuestBook<ReturnType<typeof visitor>>(customerSprite);
  book.update([]);
  return book;
}
const glutton = (book: ReturnType<typeof openedBook>) =>
  book.guests(NOTHING_KNOWN).find(({ id }) => id === 'zombie-glutton')!;

describe('the entries', () => {
  it('number every zombie once, the ordinary looks before the VIPs', () => {
    expect(ZOMBIE_ENTRIES.map(({ id }) => id)).toEqual(ZOMBIE_SPRITES);
    expect(ZOMBIE_ENTRIES.slice(0, CUSTOMER_SPRITES.length).map(({ id }) => id)).toEqual(
      CUSTOMER_SPRITES,
    );
  });

  it('give each a name and a favorite of its own, and one sentence', () => {
    expect(new Set(ZOMBIE_ENTRIES.map(({ name }) => name)).size).toBe(ZOMBIE_ENTRIES.length);
    expect(new Set(ZOMBIE_ENTRIES.map(({ favorite }) => favorite)).size).toBe(
      ZOMBIE_ENTRIES.length,
    );
    for (const { about } of ZOMBIE_ENTRIES) expect(about).toMatch(/^[^.]+\.$/);
  });
});

describe('GuestBook', () => {
  it('counts a zombie once, when it steps through the door', () => {
    const book = openedBook();
    expect(book.update([visitor(1, 0, 'glutton')])).toEqual([]);
    expect(glutton(book)).toMatchObject({ times: 0, isNew: false });
    expect(book.update([visitor(1, 100, 'glutton')]).map(({ name }) => name)).toEqual([
      'The Glutton',
    ]);
    // Still there, then gone without being served.
    expect(book.update([visitor(1, 1000, 'glutton')])).toEqual([]);
    book.update([]);
    expect(glutton(book)).toMatchObject({ times: 1, isNew: true });
  });

  it('counts the next one of the same kind, which is no longer a first meeting', () => {
    const book = openedBook();
    book.update([visitor(1, 100, 'glutton')]);
    expect(book.update([visitor(1, 1000, 'glutton'), visitor(2, 100, 'glutton')])).toEqual([]);
    expect(glutton(book).times).toBe(2);
  });

  it('counts those inside when the game loads without announcing them', () => {
    const book = new GuestBook<ReturnType<typeof visitor>>(customerSprite);
    expect(book.update([visitor(1, 1000, 'glutton')])).toEqual([]);
    expect(glutton(book).times).toBe(1);
    expect(book.hasNew).toBe(true);
  });

  it('is New until looked at, and not again on the next visit', () => {
    const book = openedBook();
    book.update([visitor(1, 100, 'glutton')]);
    expect(book.hasNew).toBe(true);
    book.lookAt('zombie-glutton');
    book.update([visitor(2, 100, 'glutton')]);
    expect(book.hasNew).toBe(false);
    expect(glutton(book).isNew).toBe(false);
  });

  it('keeps a favorite unknown until its recipe is learned or its secret dish is found', () => {
    const known = (state: Parameters<GuestBook['guests']>[0]) =>
      openedBook()
        .guests(state)
        .filter(({ dish }) => dish.known)
        .map(({ dish }) => dish.name);
    expect(known(NOTHING_KNOWN)).toEqual([]);
    expect(known({ ...NOTHING_KNOWN, knownRecipes: ['brainBurger'] })).toEqual(['Brain Burger']);
    expect(known({ ...NOTHING_KNOWN, discoveredDishes: ['brainWellington'] })).toEqual([
      'Brain Wellington',
    ]);
  });

  it('lets dev mode meet everyone, once', () => {
    const book = openedBook();
    book.update([visitor(1, 100, 'glutton')]);
    book.meetEveryone();
    expect(book.guests(NOTHING_KNOWN).every(({ times }) => times === 1)).toBe(true);
  });
});
