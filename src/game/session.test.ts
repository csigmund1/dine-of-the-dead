import { describe, expect, it } from 'vitest';
import { TICK_MS } from '../sim/clock';
import { serialize, type SaveStore } from '../sim/save';
import { createInitialState } from '../sim/state';
import { stockBrainBites } from '../sim/testUtils';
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
    expect(new Session(memoryStore(), 0, 1, 42).state).toEqual(createInitialState(42));
  });

  it('starts a new game when the save is corrupt', () => {
    expect(new Session(memoryStore('garbage'), 0, 1, 42).state).toEqual(createInitialState(42));
  });

  it('advances sim time from real time, scaled', () => {
    const session = new Session(memoryStore(), 5000, 4);
    session.update(6000);
    expect(session.state.simTimeMs).toBe(4000);
    expect(session.state.simTimeMs % TICK_MS).toBe(0);
  });

  it('runs the hook just before the last tick of a frame, and only when ticks run', () => {
    const session = new Session(memoryStore(), 0, 1, 42);
    const seen: number[] = [];
    const hook = () => seen.push(session.state.simTimeMs);
    session.update(TICK_MS / 2, hook);
    expect(seen).toEqual([]);
    session.update(TICK_MS * 3.5, hook); // 3.5 ticks of time: 3 ticks run, half a tick carried
    expect(seen).toEqual([2 * TICK_MS]);
    expect(session.clock.tickProgress).toBeCloseTo(0.5);
  });

  it('restores a saved game in a new session', () => {
    const store = memoryStore();
    const first = new Session(store, 0);
    first.update(2500);
    first.state.coins = 777;
    first.save(2500);

    const second = new Session(store, 2500);
    expect(second.state).toEqual(first.state);
  });

  it('catches up on the time since the save on its first update', () => {
    const saved = createInitialState(42);
    stockBrainBites(saved, 100);
    const hour = 3_600_000;
    const session = new Session(memoryStore(serialize(saved, 1_000)), 1_000 + hour);
    expect(session.state.simTimeMs).toBe(0);

    const events = session.update(1_000 + hour);

    expect(session.state.simTimeMs).toBe(hour);
    expect(session.state.coins).toBeGreaterThan(saved.coins);
    expect(events.at(-1)).toMatchObject({ kind: 'away', summary: { awayMs: hour - TICK_MS } });
    expect(session.update(1_000 + hour + 50)).toEqual([]); // reported once
  });

  it('applies the time scale to the time away', () => {
    const session = new Session(memoryStore(serialize(createInitialState(42), 0)), 60_000, 10);
    session.update(60_000);
    expect(session.state.simTimeMs).toBe(600_000);
  });

  it('catches up on a long gap between frames (a background tab) instead of running every tick', () => {
    const session = new Session(memoryStore(), 0, 1, 42);
    stockBrainBites(session.state, 100);
    const seen: number[] = [];
    const events = session.update(8 * 3_600_000, () => seen.push(session.state.simTimeMs));

    expect(session.state.simTimeMs).toBe(8 * 3_600_000);
    expect(seen).toEqual([8 * 3_600_000 - TICK_MS]); // the hook still runs before the last tick
    expect(events.some((e) => e.kind === 'away')).toBe(true);
  });

  it('treats a clock that went backwards as no time passing', () => {
    const session = new Session(memoryStore(serialize(createInitialState(42), 5_000)), 1_000);
    expect(session.update(1_000)).toEqual([]); // saved "in the future"
    session.update(500); // and the clock steps back again
    expect(session.state.simTimeMs).toBe(0);
    session.update(1_200);
    expect(session.state.simTimeMs).toBe(200); // only time after the latest reading counts
  });
});
