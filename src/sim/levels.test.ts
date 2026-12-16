import { describe, expect, it } from 'vitest';
import { ARRIVAL_GAP_MS } from './customers';
import { startCooking } from './kitchen';
import { gainXp, type SimEvent } from './ledger';
import {
  brainsFor,
  levelForXp,
  totalBrainsAt,
  unlocksAt,
  xpForLevel,
  xpToNextLevel,
} from './levels';
import { BOOK_IDS, recipesTaught } from './books';
import { RECIPE_IDS, RECIPES } from './recipes';
import { createInitialState, runTicks, tick, type GameState } from './state';
import {
  atLevel,
  hasStarted,
  noArrivals,
  runUntil,
  stockBrainBites,
  stoveOf,
  ticksFor,
} from './testUtils';

describe('the level curve', () => {
  it.each([
    [1, 0],
    [2, 10],
    [3, 50],
    [4, 140],
    [5, 300],
    [6, 550],
  ])('level %i needs %i XP in total', (level, xp) => {
    expect(xpForLevel(level)).toBe(xp);
  });

  it('each level costs more than the one before', () => {
    for (let level = 2; level < 30; level++) {
      const step = xpForLevel(level + 1) - xpForLevel(level);
      expect(step).toBeGreaterThan(xpForLevel(level) - xpForLevel(level - 1));
    }
  });

  it.each([
    [0, 1],
    [9, 1],
    [10, 2],
    [49, 2],
    [50, 3],
    [549, 5],
    [550, 6],
  ])('%i XP is level %i', (xp, level) => {
    expect(levelForXp(xp)).toBe(level);
  });

  it('reaching a level, exactly, is that level, for many levels', () => {
    for (let level = 1; level <= 50; level++) {
      expect(levelForXp(xpForLevel(level))).toBe(level);
      expect(levelForXp(xpForLevel(level) - 1)).toBe(Math.max(1, level - 1));
    }
  });
});

describe('brains', () => {
  it.each([
    [1, 0],
    [2, 3],
    [5, 15],
    [10, 33],
    [15, 51],
    [27, 93],
  ])('by level %i a restaurant has been given %i', (level, total) => {
    expect(totalBrainsAt(level)).toBe(total);
    let granted = 0;
    for (let l = 2; l <= level; l++) granted += brainsFor(l);
    expect(granted).toBe(total);
  });
});

describe('levelling up', () => {
  /** Adds XP and runs one tick, where the levels it reaches are granted. */
  function gain(state: GameState, xp: number): SimEvent[] {
    noArrivals(state);
    gainXp(state, xp);
    return tick(state);
  }

  it('gaining XP below the next level changes only the XP', () => {
    const state = createInitialState();
    expect(gain(state, 9)).toEqual([]);
    expect(state.xp).toBe(9);
    expect(state.brains).toBe(0);
  });

  it('reaching a level grants brains, teaches its recipes and is reported', () => {
    const state = createInitialState();
    expect(gain(state, 10)).toEqual([
      { kind: 'levelUp', level: 2, unlocks: unlocksAt(2, ['graveyardGrill']) },
    ]);
    expect(state.brains).toBe(3);
    expect(state.knownRecipes).toEqual(['brainBurger', 'fingerFries', 'wormHotdog']);
  });

  it('a big gain passes several levels, each granted and reported in order', () => {
    const state = createInitialState();
    const events = gain(state, xpForLevel(6));
    expect(events.map((e) => e.kind === 'levelUp' && e.level)).toEqual([2, 3, 4, 5, 6]);
    expect(state.brains).toBe(totalBrainsAt(6));
    expect(state.knownRecipes).toEqual(recipesTaught(['graveyardGrill'], 6));
  });

  it('each recipe unlocks at its own level, once its book is owned', () => {
    for (const id of RECIPE_IDS) {
      expect(unlocksAt(RECIPES[id].level, BOOK_IDS).recipes).toContain(id);
      expect(unlocksAt(RECIPES[id].level, []).recipes).not.toContain(id);
    }
    expect(unlocksAt(3, ['graveyardGrill'])).toEqual({
      brains: brainsFor(3),
      recipes: ['toenailChips', 'batWingNuggets'],
      books: [],
      items: ['sink'],
      expansion: true,
      staffSlot: true,
    });
    expect(unlocksAt(4, []).staffSlot).toBe(false);
    expect(unlocksAt(4, []).books).toEqual(['sweetRotSweets']);
  });

  it('a recipe already known is not learned twice', () => {
    const state = createInitialState();
    state.knownRecipes.push('fingerFries');
    gain(state, 10);
    expect(state.knownRecipes).toEqual(['brainBurger', 'fingerFries', 'wormHotdog']);
  });

  it('XP to the next level is exactly what reaches it', () => {
    const state = createInitialState();
    gain(state, 3);
    expect(xpToNextLevel(state)).toBe(7);
    expect(gain(state, xpToNextLevel(state))).toHaveLength(1);
    expect(state.level).toBe(2);
  });

  it('XP to the next level counts XP not yet granted in a tick', () => {
    const state = noArrivals(createInitialState());
    gainXp(state, xpToNextLevel(state));
    gainXp(state, xpToNextLevel(state)); // twice before a tick: levels 2 and 3
    expect(tick(state).map((e) => e.kind === 'levelUp' && e.level)).toEqual([2, 3]);
  });

  it('finishing a dish can level up during play', () => {
    const state = noArrivals(createInitialState());
    state.xp = xpForLevel(2) - 1;
    startCooking(state, stoveOf(state).id, 'brainBurger', 3000);
    runUntil(state, () => hasStarted(stoveOf(state).job));
    const events = runTicks(state, ticksFor(3000));
    expect(events).toEqual([
      { kind: 'levelUp', level: 2, unlocks: unlocksAt(2, ['graveyardGrill']) },
    ]);
  });
});

describe('arrivals', () => {
  /** Sim time between the first two zombies coming in, with food and seats for both. */
  function arrivalGap(level: number): number {
    const state = atLevel(createInitialState(7), level);
    state.workers = []; // nobody serves, so the food stays
    stockBrainBites(state, 8);
    tick(state);
    return state.nextArrivalMs - state.simTimeMs;
  }

  it('zombies come more often at higher levels', () => {
    const gap1 = arrivalGap(1);
    expect(gap1).toBeGreaterThanOrEqual(ARRIVAL_GAP_MS.min);
    expect(gap1).toBeLessThanOrEqual(ARRIVAL_GAP_MS.max);
    expect(arrivalGap(6)).toBeCloseTo(gap1 / 1.5, -1);
  });
});
