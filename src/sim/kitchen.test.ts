import { describe, expect, it } from 'vitest';
import { counterAccepts, startCooking, stockCounter } from './kitchen';
import { RECIPES } from './recipes';
import { createInitialState, type GameState } from './state';

const stoveOf = (s: GameState) => s.items.find((i) => i.kind === 'stove')!;
const counterOf = (s: GameState) => s.items.find((i) => i.kind === 'counter')!;

describe('startCooking', () => {
  it('pays for the dish and queues it on the stove', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    expect(startCooking(state, stove.id, 'brainBites')).toBe('ok');
    expect(state.coins).toBe(100 - RECIPES.brainBites.cost);
    expect(stove.job).toEqual({
      recipeId: 'brainBites',
      stage: 'waiting',
      remainingMs: RECIPES.brainBites.cookMs,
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
    expect(startCooking(state, counterOf(state).id, 'brainBites')).toBe('notAStove');
    expect(startCooking(state, 999, 'brainBites')).toBe('notAStove');
    expect(startCooking(state, stove.id, 'fingerFries')).toBe('unknownRecipe');
    state.coins = 5;
    expect(startCooking(state, stove.id, 'brainBites')).toBe('notEnoughCoins');
    expect({ ...state, coins: 100 }).toEqual(before);
  });

  it('refuses a stove that is already in use', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    startCooking(state, stove.id, 'brainBites');
    expect(startCooking(state, stove.id, 'brainBites')).toBe('busy');
    expect(state.coins).toBe(90);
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

  it('never accept anything if not a counter', () => {
    expect(counterAccepts(stoveOf(createInitialState()), 'brainBites')).toBe(false);
  });
});
