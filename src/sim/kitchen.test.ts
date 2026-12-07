import { describe, expect, it } from 'vitest';
import { placeItem } from './items';
import {
  canTakeOrder,
  cookOptions,
  cookProgress,
  counterAccepts,
  startCooking,
  stockCounter,
  takeServing,
} from './kitchen';
import { RECIPE_IDS, RECIPES } from './recipes';
import { createInitialState, STARTING_COINS } from './state';
import { counterOf, noArrivals, runUntil, stoveOf } from './testUtils';

describe('startCooking', () => {
  it('pays for the dish and queues it on the stove', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    expect(startCooking(state, stove.id, 'brainBites')).toBe('ok');
    expect(state.coins).toBe(STARTING_COINS - RECIPES.brainBites.cost);
    expect(stove.job).toEqual({
      recipeId: 'brainBites',
      remainingMs: RECIPES.brainBites.cookMs,
      totalMs: RECIPES.brainBites.cookMs,
    });
  });

  it('uses an overridden cook time (dev mode)', () => {
    const state = createInitialState();
    startCooking(state, stoveOf(state).id, 'brainBites', 3000);
    expect(stoveOf(state).job?.remainingMs).toBe(3000);
  });

  it('refuses without changing anything when it cannot cook', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    const before = structuredClone(state);
    expect(startCooking(state, counterOf(state).id, 'brainBites')).toBe('notEquipment');
    expect(startCooking(state, 999, 'brainBites')).toBe('notEquipment');
    expect(startCooking(state, stove.id, 'fingerFries')).toBe('unknownRecipe');
    state.coins = 5;
    expect(startCooking(state, stove.id, 'brainBites')).toBe('notEnoughCoins');
    expect({ ...state, coins: STARTING_COINS }).toEqual(before);
  });

  it('refuses a stove that is already in use', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    startCooking(state, stove.id, 'brainBites');
    expect(startCooking(state, stove.id, 'brainBites')).toBe('busy');
    expect(state.coins).toBe(STARTING_COINS - RECIPES.brainBites.cost);
  });
});

describe('counters', () => {
  it('accept a dish when empty or holding the same dish', () => {
    const counter = counterOf(createInitialState());
    expect(counterAccepts(counter, 'brainBites')).toBe(true);
    stockCounter(counter, { recipeId: 'brainBites', servings: 8 });
    expect(counterAccepts(counter, 'brainBites')).toBe(true);
    expect(counterAccepts(counter, 'fingerFries')).toBe(false);
  });

  it('add servings when stocking the same dish', () => {
    const counter = counterOf(createInitialState());
    stockCounter(counter, { recipeId: 'brainBites', servings: 8 });
    stockCounter(counter, { recipeId: 'brainBites', servings: 8 });
    expect(counter.dish).toEqual({ recipeId: 'brainBites', servings: 16 });
  });

  it('accept a different dish only once empty', () => {
    const counter = counterOf(createInitialState());
    stockCounter(counter, { recipeId: 'brainBites', servings: 1 });
    expect(counterAccepts(counter, 'fingerFries')).toBe(false);
    expect(takeServing(counter)).toBe('brainBites');
    expect(counter.dish).toBeUndefined();
    expect(counterAccepts(counter, 'fingerFries')).toBe(true);
    expect(takeServing(counter)).toBeNull();
  });
});

describe('cookProgress', () => {
  it('runs from 0 to 1 as time remaining falls', () => {
    const job = { recipeId: 'brainBites', totalMs: 1000 } as const;
    expect(cookProgress({ ...job, remainingMs: 1000 })).toBe(0);
    expect(cookProgress({ ...job, remainingMs: 250 })).toBe(0.75);
    expect(cookProgress({ ...job, remainingMs: 0 })).toBe(1);
  });
});

describe('cookOptions', () => {
  it('lists known recipes for the station with whether each can be cooked now', () => {
    const state = createInitialState();
    state.knownRecipes.push('fingerFries', 'eyeballPie');
    state.coins = 20;
    const options = cookOptions(state, stoveOf(state).id);
    expect(options).toEqual([
      { id: 'brainBites', result: 'ok', cookMs: RECIPES.brainBites.cookMs },
      { id: 'fingerFries', result: 'notEnoughCoins', cookMs: RECIPES.fingerFries.cookMs },
      // Eyeball Pie needs an oven, so a stove never offers it.
    ]);
  });

  it('reports the dev cook-time override as the time', () => {
    const state = createInitialState();
    expect(cookOptions(state, stoveOf(state).id, 3000)[0]?.cookMs).toBe(3000);
  });

  it('refuses recipes cooked on other equipment', () => {
    const state = createInitialState();
    state.knownRecipes.push('eyeballPie');
    state.coins = 10_000;
    expect(startCooking(state, stoveOf(state).id, 'eyeballPie')).toBe('wrongEquipment');
  });
});

describe('ovens', () => {
  /** A rich restaurant that knows every recipe, with an oven at (3,2). */
  function withOven() {
    const state = noArrivals(createInitialState());
    state.knownRecipes = [...RECIPE_IDS];
    state.coins = 10_000;
    const oven = placeItem(state, 'oven', { col: 3, row: 2 });
    if (!oven) throw new Error('oven blocked');
    return { state, oven };
  }

  it('offer only the recipes cooked in an oven', () => {
    const { state, oven } = withOven();
    expect(canTakeOrder(oven)).toBe(true);
    expect(cookOptions(state, oven.id).map((o) => o.id)).toEqual(['eyeballPie']);
    expect(startCooking(state, oven.id, 'brainBites')).toBe('wrongEquipment');
  });

  it('are worked like stoves: a worker cooks the dish and takes the pot to a counter', () => {
    const { state, oven } = withOven();
    expect(startCooking(state, oven.id, 'eyeballPie', 3000)).toBe('ok');
    expect(canTakeOrder(oven)).toBe(false);
    runUntil(state, () => counterOf(state).dish !== undefined);
    expect(counterOf(state).dish).toEqual({
      recipeId: 'eyeballPie',
      servings: RECIPES.eyeballPie.servings,
    });
    expect(oven.job).toBeUndefined();
  });
});
