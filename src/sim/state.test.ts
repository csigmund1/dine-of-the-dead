import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { createInitialState, runTicks, STARTING_COINS } from './state';

describe('game state', () => {
  it('starts with starting coins, a 6x6 floor and the starting layout', () => {
    const state = createInitialState();
    expect(state).toMatchObject({
      simTimeMs: 0,
      coins: STARTING_COINS,
      xp: 0,
      coinFraction: 0,
      brains: 0,
      bellRungMs: null,
      ownedNodes: [],
      floorSize: 6,
    });
    expect(state.items.length).toBeGreaterThan(0);
  });

  it('advances sim time by one tick per tick', () => {
    const state = createInitialState();
    runTicks(state, 25);
    expect(state.simTimeMs).toBe(25 * TICK_MS);
  });

  it('is deterministic: same inputs give the same state', () => {
    const a = createInitialState();
    const b = createInitialState();
    runTicks(a, 1234);
    runTicks(b, 1234);
    expect(a).toEqual(b);
  });
});
