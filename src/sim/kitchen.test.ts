import { describe, expect, it } from 'vitest';
import {
  cookOptions,
  cookProgress,
  counterAccepts,
  startCooking,
  stockCounter,
  takeServing,
} from './kitchen';
import { RECIPES } from './recipes';
import { createInitialState, STARTING_COINS, type GameState } from './state';
import { itemOfKind } from './testUtils';

const stoveOf = (s: GameState) => itemOfKind(s, 'stove');
const counterOf = (s: GameState) => itemOfKind(s, 'counter');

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
    expect(takeServing(counter)).toEqual({ recipeId: 'brainBites', servings: 1 });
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
