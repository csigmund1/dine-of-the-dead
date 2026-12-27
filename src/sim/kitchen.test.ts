import { describe, expect, it } from 'vitest';
import {
  canTakeOrder,
  cookCheck,
  cookProgress,
  counterAccepts,
  startCooking,
  stockCounter,
  takeServings,
} from './kitchen';
import { RECIPE_IDS, RECIPES } from './recipes';
import { createInitialState, STARTING_COINS } from './state';
import { counterOf, noArrivals, rich, runUntil, stoveOf } from './testUtils';

describe('startCooking', () => {
  it('pays for the dish and queues it on the stove', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    expect(startCooking(state, stove.id, 'brainBurger')).toBe('ok');
    expect(state.coins).toBe(STARTING_COINS - RECIPES.brainBurger.cost);
    expect(stove.job).toEqual({
      recipeId: 'brainBurger',
      remainingMs: RECIPES.brainBurger.cookMs,
      totalMs: RECIPES.brainBurger.cookMs,
      servings: RECIPES.brainBurger.servings,
    });
  });

  it('uses an overridden cook time (dev mode)', () => {
    const state = createInitialState();
    startCooking(state, stoveOf(state).id, 'brainBurger', 3000);
    expect(stoveOf(state).job?.remainingMs).toBe(3000);
  });

  it('refuses without changing anything when it cannot cook', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    const before = structuredClone(state);
    expect(startCooking(state, counterOf(state).id, 'brainBurger')).toBe('notStove');
    expect(startCooking(state, 999, 'brainBurger')).toBe('notStove');
    expect(startCooking(state, stove.id, 'fingerFries')).toBe('unknownRecipe');
    state.coins = 5;
    expect(startCooking(state, stove.id, 'brainBurger')).toBe('notEnoughCoins');
    expect({ ...state, coins: STARTING_COINS }).toEqual(before);
  });

  it('refuses a stove that is already in use', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    startCooking(state, stove.id, 'brainBurger');
    expect(startCooking(state, stove.id, 'brainBurger')).toBe('busy');
    expect(state.coins).toBe(STARTING_COINS - RECIPES.brainBurger.cost);
  });
});

describe('counters', () => {
  it('accept a dish when empty or holding the same dish', () => {
    const counter = counterOf(createInitialState());
    expect(counterAccepts(counter, 'brainBurger')).toBe(true);
    stockCounter(counter, { recipeId: 'brainBurger', servings: 8 });
    expect(counterAccepts(counter, 'brainBurger')).toBe(true);
    expect(counterAccepts(counter, 'fingerFries')).toBe(false);
  });

  it('add servings when stocking the same dish', () => {
    const counter = counterOf(createInitialState());
    stockCounter(counter, { recipeId: 'brainBurger', servings: 8 });
    stockCounter(counter, { recipeId: 'brainBurger', servings: 8 });
    expect(counter.dish).toEqual({ recipeId: 'brainBurger', servings: 16 });
  });

  it('accept a different dish only once empty', () => {
    const counter = counterOf(createInitialState());
    stockCounter(counter, { recipeId: 'brainBurger', servings: 1 });
    expect(counterAccepts(counter, 'fingerFries')).toBe(false);
    expect(takeServings(counter)).toBe('brainBurger');
    expect(counter.dish).toBeUndefined();
    expect(counterAccepts(counter, 'fingerFries')).toBe(true);
    expect(takeServings(counter)).toBeNull();
  });
});

describe('cookProgress', () => {
  it('runs from 0 to 1 as time remaining falls', () => {
    const job = { recipeId: 'brainBurger', totalMs: 1000, servings: 8 } as const;
    expect(cookProgress({ ...job, remainingMs: 1000 })).toBe(0);
    expect(cookProgress({ ...job, remainingMs: 250 })).toBe(0.75);
    expect(cookProgress({ ...job, remainingMs: 0 })).toBe(1);
  });
});

describe('stoves', () => {
  it('cook every recipe', () => {
    const state = rich();
    state.knownRecipes = [...RECIPE_IDS];
    for (const id of RECIPE_IDS) expect(cookCheck(state, stoveOf(state).id, id).result).toBe('ok');
  });

  it('are worked by a worker, who cooks the dish and takes the pot to a counter', () => {
    const state = noArrivals(rich());
    state.knownRecipes = [...RECIPE_IDS];
    const stove = stoveOf(state);
    expect(canTakeOrder(stove)).toBe(true);
    expect(startCooking(state, stove.id, 'spiderPizzaSlice', 3000)).toBe('ok');
    expect(canTakeOrder(stove)).toBe(false);
    runUntil(state, () => counterOf(state).dish !== undefined);
    expect(counterOf(state).dish).toEqual({
      recipeId: 'spiderPizzaSlice',
      servings: RECIPES.spiderPizzaSlice.servings,
    });
    expect(stove.job).toBeUndefined();
  });
});
