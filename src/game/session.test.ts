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
    expect(new Session(memoryStore(), 1, 42).state).toEqual(createInitialState(42));
  });

  it('starts a new game when the save is corrupt', () => {
    expect(new Session(memoryStore('garbage'), 1, 42).state).toEqual(createInitialState(42));
  });

  it('advances sim time from real time, scaled', () => {
    const session = new Session(memoryStore(), 4);
    session.update(1000);
    expect(session.state.simTimeMs).toBe(4000);
    expect(session.state.simTimeMs % TICK_MS).toBe(0);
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
});
