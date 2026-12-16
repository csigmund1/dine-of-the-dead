import { describe, expect, it } from 'vitest';
import {
  BELL_COOLDOWN_MS,
  bellCheck,
  bellCooldownLeft,
  ringBell,
  RUSH_MS,
  rushLeft,
} from './dinnerBell';
import { deserialize, serialize } from './save';
import { resetTree } from './skillTree';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { noArrivals, stockBrainBites, ticksFor } from './testUtils';

function withBell(): GameState {
  const state = createInitialState(7);
  state.ownedNodes = ['street-big'];
  return state;
}

describe('the dinner bell', () => {
  it('can only be rung once its node is owned', () => {
    const state = createInitialState();
    expect(ringBell(state)).toBe('notOwned');
    expect(state.bellRungMs).toBeNull();
  });

  it('starts a one minute rush, and can be rung again after ten minutes', () => {
    const state = noArrivals(withBell());
    runTicks(state, 10);
    expect(ringBell(state)).toBe('ok');
    noArrivals(state);
    expect(rushLeft(state)).toBe(RUSH_MS);
    expect(ringBell(state)).toBe('cooldown');
    runTicks(state, ticksFor(RUSH_MS));
    expect(rushLeft(state)).toBe(0);
    runTicks(state, ticksFor(BELL_COOLDOWN_MS - RUSH_MS) - 1);
    expect(bellCheck(state)).toBe('cooldown');
    tick(state);
    expect(ringBell(state)).toBe('ok');
  });

  it('brings the next zombie in at once, and the rest three times as often', () => {
    /** Time to the arrival after the one now, with food and seats for both. */
    const gapAfterOne = (ring: boolean): number => {
      const state = withBell();
      state.workers = [];
      stockBrainBites(state, 8);
      if (ring) {
        state.nextArrivalMs = 1e9;
        ringBell(state);
      }
      tick(state);
      expect(state.customers).toHaveLength(1);
      return state.nextArrivalMs - state.simTimeMs;
    };
    expect(gapAfterOne(false) / gapAfterOne(true)).toBeCloseTo(3, 1);
  });

  it('the cooldown survives a save and a reset of the tree', () => {
    const state = withBell();
    ringBell(state);
    runTicks(state, 50);
    const left = bellCooldownLeft(state);
    const loaded = deserialize(serialize(state, 0))!.state;
    expect(bellCooldownLeft(loaded)).toBe(left);
    resetTree(loaded);
    expect(ringBell(loaded)).toBe('notOwned');
    loaded.ownedNodes = ['street-big'];
    expect(ringBell(loaded)).toBe('cooldown');
  });
});
