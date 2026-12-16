import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { PATIENCE_MS, payment, type Customer } from './customers';
import { ofKind, placeItem, type Chair, type Table } from './items';
import { cookProgress, startCooking } from './kitchen';
import type { NodeId } from './skillNodes';
import { createInitialState, runTicks, tick, type GameState } from './state';
import {
  counterOf,
  finishedPot,
  firstWorker,
  noArrivals,
  runUntil,
  seatZombie,
  stockBrainBites,
  stoveOf,
  ticksFor,
} from './testUtils';

/** The starting restaurant with these nodes owned and no zombies coming in on their own. */
function owning(...ids: NodeId[]): GameState {
  const state = noArrivals(createInitialState());
  state.ownedNodes = ids;
  return state;
}

const tables = (state: GameState): Table[] => state.items.filter(ofKind('table'));
const chairs = (state: GameState): Chair[] => state.items.filter(ofKind('chair'));

describe('Simmer', () => {
  const COOK_MS = 60_000;

  /** Cooks until the cook walks away or the dish is done; returns how far along it is then. */
  function untilCookLeaves(state: GameState): number {
    startCooking(state, stoveOf(state).id, 'brainBurger', COOK_MS);
    runUntil(state, () => firstWorker(state).task?.kind === 'cook');
    runUntil(state, () => firstWorker(state).task?.kind !== 'cook');
    return cookProgress(stoveOf(state).job!);
  }

  it('without it the cook stays until the dish is done', () => {
    expect(untilCookLeaves(owning())).toBe(1);
  });

  it('the cook leaves at half time, and the dish finishes by itself just as fast', () => {
    const state = owning('kitchen-big');
    expect(untilCookLeaves(state)).toBe(0.5);
    expect(state.xp).toBe(0);
    runTicks(state, ticksFor(COOK_MS / 2) - 1);
    expect(stoveOf(state).job!.remainingMs).toBe(TICK_MS);
    expect(firstWorker(state).task).toBeNull(); // no one was sent back to it
    tick(state);
    expect(stoveOf(state).job!.remainingMs).toBe(0);
    expect(state.xp).toBe(1);
  });

  it('a dish left simmering gets a cook again when the tree is reset', () => {
    const state = owning('kitchen-big');
    untilCookLeaves(state);
    state.ownedNodes = [];
    tick(state);
    expect(firstWorker(state).task).toMatchObject({ kind: 'cook' });
    runUntil(state, () => counterOf(state).dish !== undefined);
  });
});

describe('Stacked Plates', () => {
  /** Dirties the two starting tables and `extra` more; runs until the plates are in the sink. */
  function clearAll(state: GameState, extra = 0): { stops: number[]; most: number } {
    for (let i = 0; i < extra; i++) placeItem(state, 'table', { col: 5, row: 2 + i });
    for (const table of tables(state)) table.dirtyPlates = 1;
    const stops: number[] = [];
    runUntil(state, () => {
      const { carrying } = firstWorker(state);
      const held = carrying?.kind === 'plates' ? carrying.count : 0;
      if (stops.at(-1) !== held) stops.push(held);
      return held === 0 && tables(state).every((t) => t.dirtyPlates === 0);
    });
    return { stops, most: Math.max(...stops) };
  }

  it('without it each table is a trip to the sink', () => {
    expect(clearAll(owning()).stops).toEqual([0, 1, 0, 1, 0]);
  });

  it('a worker clears both tables before going to the sink', () => {
    expect(clearAll(owning('service-right')).stops).toEqual([0, 1, 2, 0]);
  });

  it('takes three tables at most in one trip', () => {
    const state = owning('service-right');
    const { stops, most } = clearAll(state, 2);
    expect(tables(state)).toHaveLength(4);
    expect(most).toBe(3);
    expect(stops).toEqual([0, 1, 2, 3, 0, 1, 0]);
  });

  it('a worker already holding plates when the tree is reset still brings them to the sink', () => {
    const state = owning('service-right');
    for (const table of tables(state)) table.dirtyPlates = 1;
    runUntil(state, () => firstWorker(state).carrying !== null);
    state.ownedNodes = [];
    runUntil(state, () => tables(state).every((t) => t.dirtyPlates === 0));
    runUntil(state, () => firstWorker(state).task === null);
    expect(firstWorker(state).carrying).toBeNull();
  });
});

describe('Two Hands', () => {
  /** Seats a second zombie, on the second chair. */
  function seatSecond(state: GameState): Customer {
    const chair = chairs(state)[1]!;
    const zombie = seatZombie(state);
    zombie.chairId = chair.id;
    zombie.pos = { ...chair.tile };
    return zombie;
  }

  /** Two zombies waiting for Brain Burgers; runs until the waiter has taken food. */
  function twoWaiting(...ids: NodeId[]) {
    const state = owning(...ids);
    stockBrainBites(state, 8);
    const zombies = [seatZombie(state), seatSecond(state)] as const;
    runUntil(state, () => firstWorker(state).carrying !== null);
    return { state, zombies };
  }

  const isServed = (c: Customer): boolean => c.stage === 'eating' || c.stage === 'leaving';

  it('without it a waiter takes one serving', () => {
    const { state } = twoWaiting();
    expect(firstWorker(state).carrying).toMatchObject({ count: 1 });
    expect(counterOf(state).dish?.servings).toBe(7);
  });

  it('a waiter takes two servings and gives one to each zombie', () => {
    const { state, zombies } = twoWaiting('service-big');
    const worker = firstWorker(state);
    expect(worker.carrying).toMatchObject({ kind: 'serving', count: 2 });
    expect(counterOf(state).dish?.servings).toBe(6);
    runUntil(state, () => isServed(zombies[0]));
    expect(worker.carrying).toMatchObject({ kind: 'serving', count: 1 });
    expect(zombies[1].stage).toBe('waiting');
    runUntil(state, () => isServed(zombies[1]));
    expect(worker.carrying).toBeNull();
    runUntil(state, () => worker.task === null || worker.task.kind !== 'serve');
    expect(counterOf(state).dish?.servings).toBe(6);
  });

  it('a zombie whose food is in the other hand does not give up, nor get another waiter', () => {
    const { state, zombies } = twoWaiting('service-big');
    state.workers.push({ ...structuredClone(firstWorker(state)), id: 2, ...idle });
    zombies[1].waitedMs = PATIENCE_MS + TICK_MS;
    runUntil(state, () => {
      expect(state.workers[1]!.task).toBeNull();
      return isServed(zombies[0]);
    });
    expect(zombies[1].stage).toBe('waiting');
  });

  it('takes only one when there is one left, or the other zombie ordered something else', () => {
    const last = owning('service-big');
    stockBrainBites(last, 1);
    seatZombie(last);
    seatSecond(last);
    runUntil(last, () => firstWorker(last).carrying !== null);
    expect(firstWorker(last).carrying).toMatchObject({ count: 1 });

    const other = owning('service-big');
    stockBrainBites(other, 8);
    seatZombie(other);
    seatSecond(other).order = 'fingerFries';
    runUntil(other, () => firstWorker(other).carrying !== null);
    expect(firstWorker(other).carrying).toMatchObject({ count: 1 });
  });

  it('the second zombie is still served if the first is gone', () => {
    const { state, zombies } = twoWaiting('service-big');
    state.customers = state.customers.filter((c) => c !== zombies[0]);
    runUntil(state, () => isServed(zombies[1]));
  });

  it('both are served when the tree is reset on the way', () => {
    const { state, zombies } = twoWaiting('service-big');
    state.ownedNodes = [];
    runUntil(state, () => zombies.every(isServed));
  });
});

const idle = { task: null, carrying: null, handling: null, path: [], pos: { col: 4, row: 4 } };

describe('Regulars', () => {
  it('the tip never falls below half of the biggest', () => {
    const state = owning('dining-big');
    expect(payment(state, 'brainBurger', 0)).toBe(3);
    expect(payment(state, 'brainBurger', PATIENCE_MS / 4)).toBe(2.75);
    expect(payment(state, 'brainBurger', PATIENCE_MS)).toBe(2.5);
    expect(payment(owning(), 'brainBurger', PATIENCE_MS)).toBe(2);
  });
});

it('a pot carried while powers change hands is unharmed', () => {
  const state = owning();
  finishedPot(state);
  runUntil(state, () => firstWorker(state).carrying !== null);
  state.ownedNodes = ['kitchen-big', 'service-big', 'service-right'];
  runUntil(state, () => counterOf(state).dish?.servings === 8);
});
