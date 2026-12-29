import { describe, expect, it } from 'vitest';
import { TICK_MS } from '../sim/clock';
import type { SaveStore } from '../sim/save';
import { createInitialState } from '../sim/state';
import { Session } from './session';

function memoryStore(initial: string | null = null): SaveStore & { data: string | null } {
  return {
    data: initial,
    read() {
      return this.data;
    },
    write(value) {
      this.data = value;
    },
  };
}

describe('Session', () => {
  it('starts a new game when there is no save', () => {
    expect(new Session(memoryStore(), { seed: 42 }).state).toEqual(createInitialState(42));
  });

  it('starts a new game when the save is corrupt', () => {
    expect(new Session(memoryStore('garbage'), { seed: 42 }).state).toEqual(createInitialState(42));
  });

  it('advances sim time from real time, scaled', () => {
    const session = new Session(memoryStore(), { timeScale: 4 });
    session.update(1000);
    expect(session.state.simTimeMs).toBe(4000);
    expect(session.state.simTimeMs % TICK_MS).toBe(0);
  });

  it('runs the hook just before the last tick of a frame, and only when ticks run', () => {
    const session = new Session(memoryStore(), { seed: 42 });
    const seen: number[] = [];
    const hook = () => seen.push(session.state.simTimeMs);
    session.update(TICK_MS / 2, hook);
    expect(seen).toEqual([]);
    session.update(TICK_MS * 3, hook); // 3.5 ticks of time: 3 ticks run, half a tick carried
    expect(seen).toEqual([2 * TICK_MS]);
    expect(session.clock.tickProgress).toBeCloseTo(0.5);
  });

  it('restores a saved game in a new session', () => {
    const store = memoryStore();
    const first = new Session(store);
    first.update(2500);
    first.state.coins = 777;
    first.save(123);

    const second = new Session(store);
    expect(second.state).toEqual(first.state);
  });

  it('catches up with the time since the save, and tells it once', () => {
    const store = memoryStore();
    const first = new Session(store, { seed: 1 });
    first.state.items.forEach((item) => {
      if (item.kind === 'counter') item.dish = { recipeId: 'brainBurger', servings: 8 };
    });
    first.save(1_000);
    const HOUR = 3_600_000;
    const back = new Session(store, { nowMs: 1_000 + HOUR });
    expect(back.takeReport()).toMatchObject({ awayMs: HOUR, served: 8, coins: 16 });
    expect(back.takeReport()).toBeNull();
    // A moment is not being away, and neither is a clock set back.
    for (const nowMs of [20_000, 0]) {
      const session = new Session(store, { nowMs });
      expect(session.takeReport()).toBeNull();
      expect(session.state).toEqual(first.state);
    }
  });

  it('hours in a hidden tab are not lost when it is closed', () => {
    const store = memoryStore();
    const tab = new Session(store, { nowMs: 1_000 });
    tab.catchUpTo(2_000); // the last frame
    tab.save(3_600_000);
    expect(JSON.parse(store.data!)).toMatchObject({ savedAtMs: 2_000 });
  });

  it('starts over with a new diner, which the old one no longer overwrites', () => {
    const store = memoryStore();
    const old = new Session(store);
    old.state.coins = 777;
    old.save(1);
    old.startOver(42);
    old.update(1000);
    old.save(43); // as when the page is closed
    expect(new Session(store).state).toEqual(createInitialState(42));
  });
});
