import { describe, expect, it } from 'vitest';
import { cookbookPages, secretPages } from '../../../sim/cookbook';
import { createInitialState } from '../../../sim/state';
import { cookBlocked, goalWords, recipeRow, secretRow, spreadCount } from './dishRows';

describe('a dish on a page', () => {
  const [burger, fries] = cookbookPages(createInitialState(), 'graveyardGrill').map(recipeRow);

  it('says how long it takes, what it gives and what it costs', () => {
    expect(burger).toMatchObject({
      name: 'Brain Burger',
      numbers: ['1m   8 servings', 'Earns ¢16, 1 XP'],
      note: '0/240 served',
      warns: false,
      cook: { cost: 10 },
      spoken: 'Brain Burger. 1m, 8 servings. Earns 16 coins and 1 XP. 0 chef hats. 0/240 served.',
    });
  });

  it('keeps its name to itself until it is learned', () => {
    expect(fries).toMatchObject({
      name: '???',
      numbers: ['Serve 25 Brain Burger'],
      note: '0 of 25',
      cook: null,
    });
    expect(fries?.spoken).toBe('???. Serve 25 Brain Burger. 0 of 25.');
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

describe('goalWords', () => {
  it('names only dishes known and zombies met', () => {
    const goal = { kind: 'feed', look: 'zombie-farmer', count: 10 } as const;
    expect(goalWords({ goal, isNamed: true })).toBe('Feed Farmer Mulch 10 times');
    expect(goalWords({ goal, isNamed: false })).toBe('Feed ??? 10 times');
    expect(goalWords({ goal: { kind: 'rush', count: 20 }, isNamed: true })).toBe(
      'Serve 20 zombies in 5 min',
    );
  });
});

describe('cookBlocked', () => {
  it('names why a recipe cannot be cooked now, or null if it can', () => {
    expect(cookBlocked('ok')).toBeNull();
    expect(cookBlocked('noFreeStove')).toBe('No free stove');
    expect(cookBlocked('notEnoughCoins')).toBe('Not enough coins');
    expect(cookBlocked('busy')).toBe('Already cooking');
  });
});

describe('spreadCount', () => {
  it('fits four dishes on a spread, and shows at least one', () => {
    expect([11, 8, 9, 0].map(spreadCount)).toEqual([3, 2, 3, 1]);
  });
});
