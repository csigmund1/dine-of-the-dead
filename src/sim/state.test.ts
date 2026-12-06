import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { createInitialState, runTicks, STARTING_COINS } from './state';

describe('game state', () => {
  it('starts with starting coins and nothing else', () => {
    expect(createInitialState()).toEqual({
      simTimeMs: 0,
      coins: STARTING_COINS,
      xp: 0,
      brains: 0,
      floorSize: 6,
    });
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
