import { describe, expect, it } from 'vitest';
import { placeItem } from './items';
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
    expect(startCooking(state, counterOf(state).id, 'brainBurger')).toBe('notEquipment');
    expect(startCooking(state, 999, 'brainBurger')).toBe('notEquipment');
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

describe('cooking on equipment', () => {
  it('refuses recipes cooked on other equipment', () => {
    const state = createInitialState();
    state.knownRecipes.push('spiderPizzaSlice');
    state.coins = 10_000;
    expect(startCooking(state, stoveOf(state).id, 'spiderPizzaSlice')).toBe('wrongEquipment');
  });
});

describe('ovens', () => {
  /** A rich restaurant that knows every recipe, with an oven at (3,2). */
  function withOven() {
    const state = noArrivals(rich());
    state.knownRecipes = [...RECIPE_IDS];
    const oven = placeItem(state, 'oven', { col: 3, row: 2 });
    if (!oven) throw new Error('oven blocked');
    return { state, oven };
  }

  it('take only the recipes cooked in an oven', () => {
    const { state, oven } = withOven();
    expect(canTakeOrder(oven)).toBe(true);
    for (const id of RECIPE_IDS) {
      const result = cookCheck(state, oven.id, id).result;
      expect(result).toBe(RECIPES[id].equipment === 'oven' ? 'ok' : 'wrongEquipment');
    }
    expect(startCooking(state, oven.id, 'brainBurger')).toBe('wrongEquipment');
  });

  it('are worked like stoves: a worker cooks the dish and takes the pot to a counter', () => {
    const { state, oven } = withOven();
    expect(startCooking(state, oven.id, 'spiderPizzaSlice', 3000)).toBe('ok');
    expect(canTakeOrder(oven)).toBe(false);
    runUntil(state, () => counterOf(state).dish !== undefined);
    expect(counterOf(state).dish).toEqual({
      recipeId: 'spiderPizzaSlice',
      servings: RECIPES.spiderPizzaSlice.servings,
    });
    expect(oven.job).toBeUndefined();
  });
});
