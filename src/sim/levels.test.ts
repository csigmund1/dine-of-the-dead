import { describe, expect, it } from 'vitest';
import { ARRIVAL_GAP_MS } from './customers';
import { startCooking } from './kitchen';
import { gainXp, type SimEvent } from './ledger';
import {
  brainsFor,
  levelForXp,
  levelProgress,
  unlocksAt,
  xpForLevel,
  xpToNextLevel,
} from './levels';
import { createInitialState, runTicks, tick, type GameState } from './state';
import {
  arrivalGap,
  hasStarted,
  noArrivals,
  runUntil,
  stoveOf,
  ticksFor,
  totalBrainsAt,
} from './testUtils';

describe('the level curve', () => {
  it.each([
    [1, 0],
    [2, 40],
    [3, 200],
    [4, 560],
    [9, 8160],
    [10, 11_400], // from here on each costs 360 more than the last
    [11, 15_000],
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
    [39, 1],
    [40, 2],
    [199, 2],
    [200, 3],
    [11_399, 9],
    [11_400, 10],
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

describe('progress within a level', () => {
  it.each([
    [0, 1, 0, 40],
    [39, 1, 39, 40],
    [40, 2, 0, 160], // a new level starts from nothing
    [60, 2, 20, 160],
    [200, 2, 160, 160], // reached, but the level is only granted at the end of the tick
    [5, 2, 0, 160],
  ])('%i XP at level %i is %i of %i', (xp, level, earned, needed) => {
    expect(levelProgress({ xp, level })).toEqual({ earned, needed });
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

  it('reaching a level grants brains and is reported', () => {
    const state = createInitialState();
    expect(gain(state, xpForLevel(2))).toEqual([
      { kind: 'levelUp', level: 2, unlocks: unlocksAt(2) },
    ]);
    expect(state.brains).toBe(3);
    expect(state.knownRecipes).toEqual(['brainBurger']); // challenges teach recipes
  });

  it('a big gain passes several levels, each granted and reported in order', () => {
    const state = createInitialState();
    const events = gain(state, xpForLevel(6));
    expect(events.map((e) => e.kind === 'levelUp' && e.level)).toEqual([2, 3, 4, 5, 6]);
    expect(state.brains).toBe(totalBrainsAt(6));
  });

  it('a level brings brains and what goes on sale at it', () => {
    expect(unlocksAt(3)).toEqual({
      brains: brainsFor(3),
      books: [],
      items: ['sink'],
      expansion: true,
      staffSlot: true,
    });
    expect(unlocksAt(4).staffSlot).toBe(false);
    expect(unlocksAt(4).books).toEqual(['sweetRotSweets']);
  });

  it('XP to the next level is exactly what reaches it', () => {
    const state = createInitialState();
    gain(state, 3);
    expect(xpToNextLevel(state)).toBe(37);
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
    expect(events).toEqual([{ kind: 'levelUp', level: 2, unlocks: unlocksAt(2) }]);
  });
});

describe('arrivals', () => {
  it('zombies come more often at higher levels', () => {
    const gap1 = arrivalGap(1);
    expect(gap1).toBeGreaterThanOrEqual(ARRIVAL_GAP_MS.min);
    expect(gap1).toBeLessThanOrEqual(ARRIVAL_GAP_MS.max);
    expect(arrivalGap(6)).toBeCloseTo(gap1 / 1.5, -1);
  });
});
