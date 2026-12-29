import { describe, expect, it } from 'vitest';
import { billOf, serveCustomer } from './customers';
import { FAVORITE_DRAW } from './favorites';
import { SERVED_POINTS } from './frenzy';
import {
  favoriteDraw,
  HAT_DRAW,
  HAT_POINTS,
  hasFans,
  hatProgress,
  hatTargets,
  servingPrice,
} from './hats';
import { dishTerms } from './kitchen';
import { RECIPE_IDS, RECIPES } from './recipes';
import { deserialize, serialize } from './save';
import { createInitialState, tick } from './state';
import { noArrivals, seatZombie } from './testUtils';

describe('what a hat takes', () => {
  it('is more pots of a short dish, and more cooking time of a long one', () => {
    const byTime = [...RECIPE_IDS].sort((a, b) => RECIPES[a].cookMs - RECIPES[b].cookMs);
    const pots = byTime.map((id) => hatTargets(id)[0]! / RECIPES[id].servings);
    const hours = byTime.map((id, i) => (pots[i]! * RECIPES[id].cookMs) / 3_600_000);
    expect([pots[0], pots.at(-1)].map((n) => Math.round(n!))).toEqual([30, 4]);
    expect(hours[0]).toBeCloseTo(0.5);
    expect(hours.at(-1)).toBeCloseTo(50, -1);
    expect(hatTargets('brainBurger')).toEqual([240, 720, 1920]);
  });
});

describe('a chef hat', () => {
  it('is earned by servings, reported once, and saved', () => {
    const state = noArrivals(createInitialState());
    state.workers = [];
    state.stats.dishesServed.brainBurger = 239;
    expect(tick(state)).toEqual([]);
    serveCustomer(state, seatZombie(state));
    expect(tick(state)).toContainEqual({ kind: 'hat', recipeId: 'brainBurger', hats: 1 });
    expect(tick(state)).toEqual([]);
    expect(hatProgress(state, 'brainBurger')).toEqual({ hats: 1, served: 240, next: 720 });
    expect(deserialize(serialize(state, 0))?.state.hats).toEqual({ brainBurger: 1 });
  });

  it('several at once are each reported', () => {
    const state = noArrivals(createInitialState());
    state.stats.dishesServed.brainBurger = 5000;
    expect(tick(state).filter(({ kind }) => kind === 'hat')).toHaveLength(3);
    expect(hatProgress(state, 'brainBurger').next).toBeNull();
  });

  it('the first makes pots a fifth bigger', () => {
    const state = createInitialState();
    state.hats.fingerFries = 1;
    expect(dishTerms(state, 'fingerFries').servings).toBe(24);
    expect(dishTerms(state, 'brainBurger').servings).toBe(8);
  });

  it('the second draws its fans more, or raises the price of a dish without any', () => {
    const state = createInitialState();
    Object.assign(state.hats, { wormHotdog: 2, toenailChips: 2 });
    expect([hasFans('wormHotdog'), hasFans('toenailChips')]).toEqual([true, false]);
    expect(favoriteDraw(state, 'zombie-farmer')).toBe(HAT_DRAW);
    expect(favoriteDraw(state, 'zombie-cop')).toBe(FAVORITE_DRAW);
    expect(servingPrice(state, 'wormHotdog')).toBe(3);
    expect(servingPrice(state, 'toenailChips')).toBeCloseTo(3.3);
    const zombie = { ...seatZombie(state), order: 'toenailChips' as const };
    expect(billOf(state, zombie).price).toBeCloseTo(3.3);
  });

  it('the third makes the dish fill the frenzy meter twice as fast', () => {
    const state = createInitialState();
    state.hats.brainBurger = 3;
    serveCustomer(state, seatZombie(state));
    expect(state.frenzy.meter).toBe(SERVED_POINTS * HAT_POINTS);
  });
});
