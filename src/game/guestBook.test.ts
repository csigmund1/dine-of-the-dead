import { describe, expect, it } from 'vitest';
import type { GameState } from '../sim/state';
import { guestsOf } from './guestBook';
import { ORDINARY_LOOKS } from '../sim/looks';
import { ZOMBIE_SPRITES } from './pose';
import { ZOMBIE_ENTRIES } from './zombieEntries';

describe('the entries', () => {
  it('number every zombie once, the ordinary looks before the VIPs', () => {
    expect(ZOMBIE_ENTRIES.map(({ id }) => id)).toEqual(ZOMBIE_SPRITES);
    expect(ZOMBIE_ENTRIES.slice(0, ORDINARY_LOOKS.length).map(({ id }) => id)).toEqual(
      ORDINARY_LOOKS,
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

describe('guestsOf', () => {
  const NOBODY = { guests: {}, knownRecipes: [], discoveredDishes: [] };

  it('lists every zombie, met or not', () => {
    const guests = guestsOf({
      ...NOBODY,
      guests: { 'zombie-glutton': { visits: 3, fed: 2, isNew: true } },
    });
    expect(guests).toHaveLength(ZOMBIE_ENTRIES.length);
    expect(guests.filter(({ times }) => times > 0)).toMatchObject([
      { name: 'The Glutton', times: 3, isNew: true },
    ]);
  });

  it('keeps a favorite unknown until its recipe is learned or its secret dish is found', () => {
    const known = (state: Partial<GameState>) =>
      guestsOf({ ...NOBODY, ...state })
        .filter(({ dish }) => dish.known)
        .map(({ dish }) => dish.name);
    expect(known({})).toEqual([]);
    expect(known({ knownRecipes: ['brainBurger'] })).toEqual(['Brain Burger']);
    expect(known({ discoveredDishes: ['brainWellington'] })).toEqual(['Brain Wellington']);
  });
});
