import { describe, expect, it } from 'vitest';
import { PATIENCE_MS, SERVE_XP, type Customer } from './customers';
import { ofKind, type Counter } from './items';
import { stockCounter } from './kitchen';
import { foodOnTheWay, spareServings, unorderedOn } from './orders';
import { createInitialState, runTicks, tick, type GameState } from './state';
import {
  counterOf,
  firstWorker,
  itemOfKind,
  owning,
  placeAnyway,
  runUntil,
  seatZombie,
  stockBrainBites,
  ticksFor,
} from './testUtils';
import { throwOutSplit } from './throwOut';
import { GLUTTON_PLATE_MS, gluttonOrder } from './vips';

/** Seats a Glutton that ordered this many Brain Burgers. */
function seatGlutton(state: GameState, servings: number): Customer {
  return Object.assign(seatZombie(state), { kind: 'glutton', servings });
}

/** Seats an ordinary zombie on the second chair. */
function seatSecond(state: GameState): Customer {
  return seatZombie(state, 0, state.items.filter(ofKind('chair'))[1]);
}

/** A second counter with this many Brain Burgers. */
function secondCounter(state: GameState, servings: number): Counter {
  const counter = placeAnyway(state, 'counter', { col: 5, row: 3 });
  stockCounter(counter, { recipeId: 'brainBurger', servings });
  return counter;
}

describe("the Glutton's order", () => {
  const orders = (stock: number) => {
    const state = createInitialState();
    stockBrainBites(state, stock);
    return Array.from({ length: 500 }, () => gluttonOrder(state)?.servings);
  };

  it('is 5 to 20 servings', () => {
    const sizes = new Set(orders(50));
    expect(Math.min(...[...sizes].map(Number))).toBe(5);
    expect(Math.max(...[...sizes].map(Number))).toBe(20);
    expect(sizes.size).toBe(16);
  });

  it('is never more than the counter has that no one ordered', () => {
    expect(Math.max(...orders(8).map(Number))).toBe(8);
    expect(orders(4)[0]).toBeUndefined();
  });

  it('is for a dish with enough servings, whatever else is on the counters', () => {
    const state = createInitialState();
    stockBrainBites(state, 4);
    const counter = placeAnyway(state, 'counter', { col: 5, row: 3 });
    stockCounter(counter, { recipeId: 'fingerFries', servings: 9 });
    for (let i = 0; i < 20; i++) expect(gluttonOrder(state)?.order).toBe('fingerFries');
  });

  it('is set aside when it sets off: no one else can order it, nor can it be thrown out', () => {
    const state = createInitialState();
    state.workers = [];
    stockBrainBites(state, 5);
    tick(state, { forcedKind: 'glutton' });
    expect(state.customers[0]).toMatchObject({ kind: 'glutton', servings: 5 });
    expect(spareServings(state).get('brainBurger')).toBe(0);
    const counter = counterOf(state);
    expect(throwOutSplit(state, { ...counter, dish: counter.dish! })).toEqual({
      thrown: 0,
      kept: 5,
    });
    runTicks(state, ticksFor(30_000), { forcedKind: 'glutton' });
    expect(state.customers).toHaveLength(1);
  });
});

describe('serving a Glutton', () => {
  it('one waiter brings the whole order in one trip', () => {
    const state = owning();
    stockBrainBites(state, 30);
    const glutton = seatGlutton(state, 12);
    runUntil(state, () => firstWorker(state).carrying !== null);
    expect(firstWorker(state).carrying).toMatchObject({ kind: 'serving', count: 12 });
    expect(counterOf(state).dish?.servings).toBe(18);
    expect(unorderedOn(state, { ...counterOf(state), dish: counterOf(state).dish! })).toBe(18);
    runUntil(state, () => glutton.stage === 'eating');
    expect(firstWorker(state).carrying).toBeNull();
    expect(counterOf(state).dish?.servings).toBe(18);
  });

  it('goes to the counter that has it all', () => {
    const state = owning();
    stockBrainBites(state, 3);
    const big = secondCounter(state, 12);
    seatGlutton(state, 12);
    runUntil(state, () => firstWorker(state).carrying !== null);
    expect(firstWorker(state).carrying).toMatchObject({ count: 12 });
    expect(big.dish).toBeUndefined();
    expect(counterOf(state).dish?.servings).toBe(3);
  });

  it('collects from two counters when neither has it all, and does not lose its customer', () => {
    const state = owning();
    stockBrainBites(state, 6);
    const other = secondCounter(state, 6);
    const glutton = seatGlutton(state, 10);
    runUntil(state, () => firstWorker(state).carrying !== null);
    expect(firstWorker(state).carrying).toMatchObject({ count: 6 });
    expect(spareServings(state).get('brainBurger')).toBe(2); // 4 more are still set aside
    expect(foodOnTheWay(state, glutton)).toBe(true);
    glutton.waitedMs = PATIENCE_MS;
    runUntil(state, () => glutton.stage !== 'waiting');
    expect(glutton.stage).toBe('eating');
    expect((counterOf(state).dish?.servings ?? 0) + (other.dish?.servings ?? 0)).toBe(2);
  });

  it('Two Hands adds no second order to the stack, nor the stack to a second order', () => {
    for (const gluttonFirst of [true, false]) {
      const state = owning('service-big');
      stockBrainBites(state, 30);
      const glutton = seatGlutton(state, 8);
      const other = seatSecond(state);
      if (!gluttonFirst) state.customers.reverse();
      runUntil(state, () => firstWorker(state).carrying !== null);
      expect(firstWorker(state).carrying).toMatchObject({ count: gluttonFirst ? 8 : 1 });
      runUntil(state, () => glutton.stage === 'eating' && other.stage !== 'waiting');
      expect(counterOf(state).dish?.servings).toBe(21);
    }
  });
});

describe('a Glutton at its table', () => {
  /** A Glutton that has just been served this many Brain Burgers, with no wait. */
  function served(servings: number, state = owning()) {
    const glutton = seatGlutton(state, servings);
    glutton.stage = 'eating';
    return { state, glutton };
  }

  it('eats a plate every 3 s', () => {
    const { state, glutton } = served(7);
    runTicks(state, ticksFor(7 * GLUTTON_PLATE_MS) - 1);
    expect(glutton.stage).toBe('eating');
    tick(state);
    expect(glutton.stage).toBe('leaving');
    expect(GLUTTON_PLATE_MS).toBe(3000);
  });

  it('pays the price and the tip for every serving', () => {
    const { state, glutton } = served(7);
    glutton.waitedMs = PATIENCE_MS / 2;
    const before = state.coins;
    runUntil(state, () => glutton.stage === 'leaving');
    expect(state.coins - before).toBe(Math.floor(7 * 2.5));
  });

  it('gives XP for every serving', () => {
    const state = owning();
    stockBrainBites(state, 9);
    const glutton = seatGlutton(state, 9);
    runUntil(state, () => glutton.stage === 'eating');
    expect(state.xp).toBe(9 * SERVE_XP);
  });

  it('leaves a plate for every serving, cleared as one load', () => {
    const { state, glutton } = served(7);
    runUntil(state, () => glutton.stage === 'leaving');
    const table = itemOfKind(state, 'table');
    expect(table.dirtyPlates).toBe(7);
    runUntil(state, () => firstWorker(state).carrying !== null);
    expect(firstWorker(state).carrying).toEqual({ kind: 'plates', count: 7 });
    expect(table.dirtyPlates).toBe(0);
    runUntil(state, () => firstWorker(state).carrying === null);
  });

  it('its table is one of the three Stacked Plates lets a worker clear', () => {
    const { state, glutton } = served(7, owning('service-right'));
    glutton.eatingMs = 7 * GLUTTON_PLATE_MS;
    tick(state);
    state.items.filter(ofKind('table'))[1]!.dirtyPlates = 1;
    let most = 0;
    runUntil(state, () => {
      const { carrying } = firstWorker(state);
      if (carrying?.kind === 'plates') most = Math.max(most, carrying.count);
      return most > 0 && !carrying;
    });
    expect(most).toBe(8);
  });
});
