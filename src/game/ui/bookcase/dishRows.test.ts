import { describe, expect, it } from 'vitest';
import { cookbookPages, secretPages } from '../../../sim/cookbook';
import { createInitialState } from '../../../sim/state';
import { cookBlocked, recipeRow, secretRow, spreadCount } from './dishRows';

describe('a dish on a page', () => {
  const [burger, fries] = cookbookPages(createInitialState(), 'graveyardGrill').map(recipeRow);

  it('says how long it takes, what it gives and what it costs', () => {
    expect(burger).toMatchObject({
      name: 'Brain Burger',
      numbers: ['1m   8 servings', 'Earns ¢16, 1 XP'],
      note: 'Stove',
      warns: false,
      cook: { cost: 10 },
      spoken: 'Brain Burger. 1m, 8 servings. Earns 16 coins and 1 XP. Stove.',
    });
  });

  it('keeps its name to itself until it is learned', () => {
    expect(fries).toMatchObject({ name: '???', note: 'Recipe at Lv 2', cook: null });
    expect(JSON.stringify(fries?.spoken)).not.toContain('Fries');
  });

  it('is never cooked when it is secret', () => {
    const state = createInitialState();
    state.discoveredDishes.push('brainWellington');
    const [found, hidden] = secretPages(state).map(secretRow);
    expect(found).toMatchObject({ name: 'Brain Wellington', known: true, cook: null });
    expect(hidden).toMatchObject({ name: '???', known: false, cook: null });
    expect(hidden?.spoken).not.toContain('Vein');
  });
});

describe('cookBlocked', () => {
  it('names why a recipe cannot be cooked now, or null if it can', () => {
    expect(cookBlocked('ok', 'stove')).toBeNull();
    expect(cookBlocked('noFreeStation', 'oven')).toBe('No free oven');
    expect(cookBlocked('notEnoughCoins', 'stove')).toBe('Not enough coins');
    expect(cookBlocked('wrongEquipment', 'oven')).toBe('Cooked in the oven');
    expect(cookBlocked('busy', 'stove')).toBe('Already cooking');
  });
});

describe('spreadCount', () => {
  it('fits four dishes on a spread, and shows at least one', () => {
    expect([11, 8, 9, 0].map(spreadCount)).toEqual([3, 2, 3, 1]);
  });
});
