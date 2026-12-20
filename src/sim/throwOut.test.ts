import { describe, expect, it } from 'vitest';
import { unclaimedDishes } from './customers';
import { ofKind, type Counter } from './items';
import { counterAccepts, stockCounter } from './kitchen';
import { createInitialState, tick, type GameState } from './state';
import {
  counterOf,
  finishedPot,
  firstWorker,
  noArrivals,
  placeAnyway,
  runUntil,
  seatZombie,
  stockBrainBites,
  stoveOf,
  ticksFor,
} from './testUtils';
import { throwOut, throwOutCheck } from './throwOut';

/** A new game where no zombies come in on their own, with Brain Burger on its counter. */
function stocked(servings: number): GameState {
  const state = noArrivals(createInitialState());
  stockBrainBites(state, servings);
  return state;
}

/** A zombie waiting in each chair (two in the starting layout). */
function fillChairs(state: GameState): void {
  for (const chair of state.items.filter(ofKind('chair'))) seatZombie(state, 0, chair);
}

/** A second counter, beside the first, holding `servings` of Brain Burger. */
function secondCounter(state: GameState, servings: number): Counter {
  const counter = placeAnyway(state, 'counter', { col: 4, row: 0 });
  stockCounter(counter, { recipeId: 'brainBurger', servings });
  return counter;
}

/** Brain Burger on two counters, 3 and 2, with 3 zombies waiting for it: 2 spare. */
function twoCounters(): { state: GameState; first: Counter; second: Counter } {
  const state = stocked(3);
  const second = secondCounter(state, 2);
  orders(state, 3);
  return { state, first: counterOf(state), second };
}

/** `count` zombies that have ordered Brain Burger and wait for it (all in the first chair). */
function orders(state: GameState, count: number): void {
  for (let i = 0; i < count; i++) seatZombie(state);
}

describe('throwing food out', () => {
  it('throws away servings nobody ordered, leaving the counter free for any dish', () => {
    const state = stocked(8);
    const counter = counterOf(state);
    expect(throwOutCheck(state, counter.id)).toMatchObject({ result: 'ok', thrown: 8, kept: 0 });
    expect(throwOut(state, counter.id)).toBe('ok');
    expect(counter.dish).toBeUndefined();
    expect(counterAccepts(counter, 'fingerFries')).toBe(true);
  });

  it('keeps the servings zombies are waiting for; the counter frees once they are served', () => {
    const state = stocked(8);
    fillChairs(state);
    const counter = counterOf(state);
    expect(throwOut(state, counter.id)).toBe('ok');
    expect(counter.dish).toEqual({ recipeId: 'brainBurger', servings: 2 });
    expect(counterAccepts(counter, 'fingerFries')).toBe(false);

    runUntil(state, () => state.customers.every((c) => c.stage === 'eating'));
    expect(counter.dish).toBeUndefined();
    expect(counterAccepts(counter, 'fingerFries')).toBe(true);
  });

  it('with the dish on two counters, keeps only the orders the other counter cannot cover', () => {
    const { state, first, second } = twoCounters();
    expect(throwOut(state, first.id)).toBe('ok');
    expect(first.dish?.servings).toBe(1); // 2 thrown; with the second's 2, 3 stay for 3 orders
    expect(throwOutCheck(state, second.id)).toEqual({ result: 'allOrdered' });
  });

  it('empties the other counter instead when the first covers every order', () => {
    const { state, first, second } = twoCounters();
    expect(throwOutCheck(state, second.id)).toMatchObject({ thrown: 2, kept: 0 });
    throwOut(state, second.id);
    expect(second.dish).toBeUndefined(); // the first counter's 3 cover the 3 orders
    expect(first.dish?.servings).toBe(3);
  });

  it('throws out no more than the player was asked about, even if more became spare since', () => {
    const state = stocked(3);
    orders(state, 2); // 1 spare
    const counter = counterOf(state);
    const asked = throwOutCheck(state, counter.id);
    expect(asked).toMatchObject({ thrown: 1 });
    state.customers = []; // both zombies give up: now all 3 are spare
    expect(throwOut(state, counter.id, 1)).toBe('ok');
    expect(counter.dish?.servings).toBe(2);
  });

  it('refuses a non-counter, an empty counter and all-ordered servings, changing nothing', () => {
    const state = noArrivals(createInitialState());
    const counter = counterOf(state);
    const before = structuredClone(state);
    expect(throwOut(state, stoveOf(state).id)).toBe('notCounter');
    expect(throwOut(state, 999)).toBe('notCounter');
    expect(throwOut(state, counter.id)).toBe('empty');
    expect(state).toEqual(before);

    stockBrainBites(state, 2);
    orders(state, 2);
    const ordered = structuredClone(state);
    expect(throwOutCheck(state, counter.id)).toEqual({ result: 'allOrdered' });
    expect(throwOut(state, counter.id)).toBe('allOrdered');
    expect(state).toEqual(ordered);
  });

  it('no new zombie comes for a dish that was thrown out', () => {
    const state = createInitialState();
    state.workers = []; // nobody serves, so only the throwing out takes food away
    stockBrainBites(state, 8);
    runUntil(state, () => state.customers.length === 1);
    expect(throwOut(state, counterOf(state).id)).toBe('ok');
    expect(counterOf(state).dish?.servings).toBe(1); // the one coming in still gets fed
    expect(unclaimedDishes(state)).toEqual([]);
    for (let i = 0; i < ticksFor(60_000); i++) tick(state);
    expect(state.customers.map((c) => c.order)).toEqual(['brainBurger']);
  });

  it('a pot on its way to the counter still goes there', () => {
    const state = stocked(3);
    finishedPot(state);
    const counter = counterOf(state);
    runUntil(state, () => firstWorker(state).carrying?.kind === 'pot');
    throwOut(state, counter.id);
    expect(counter.dish).toBeUndefined();
    runUntil(state, () => firstWorker(state).task === null);
    expect(counter.dish).toEqual({ recipeId: 'brainBurger', servings: 8 });
  });
});
