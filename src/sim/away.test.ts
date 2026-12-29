import { describe, expect, it } from 'vitest';
import { catchUp, happenedAway } from './away';
import { createInitialState, runTicks, type GameState } from './state';
import {
  counterOf,
  finishedPot,
  noArrivals,
  owning,
  seatZombie,
  stockBrainBites,
  stoveOf,
} from './testUtils';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function cooking(state: GameState, minutes: number, servings = 20): GameState {
  const ms = minutes * MINUTE;
  stoveOf(state).job = { recipeId: 'fingerFries', servings, remainingMs: ms, totalMs: ms };
  return state;
}

describe('while the player is away', () => {
  it('nothing happens in a diner with no food', () => {
    const state = noArrivals(createInitialState());
    const before = structuredClone(state);
    const report = catchUp(state, 12 * HOUR);
    expect(happenedAway(report)).toBe(false);
    expect(state).toEqual(before);
  });

  it('a dish cooks on, and is sold once it is done, at the price without a tip', () => {
    const state = cooking(noArrivals(createInitialState()), 30);
    const { coins, xp } = state;
    expect(catchUp(state, 29 * MINUTE)).toMatchObject({ finished: [], served: 0 });
    expect(stoveOf(state).job?.remainingMs).toBe(MINUTE);
    const report = catchUp(state, HOUR);
    expect(report).toMatchObject({ finished: ['fingerFries'], served: 20, coins: 20 * 3 });
    expect(state.coins).toBe(coins + 60);
    expect(state.xp).toBe(xp + 4 + 20);
    expect(state.stats).toMatchObject({
      zombiesServed: 20,
      tips: 0,
      dishesCooked: { fingerFries: 1 },
      dishesServed: { fingerFries: 20 },
    });
    expect(counterOf(state).dish).toBeUndefined();
    expect(stoveOf(state).job).toBeUndefined();
  });

  it('the only worker cannot sell while cooking, unless the dish simmers', () => {
    const sold = (state: GameState) => {
      stockBrainBites(state, 50);
      return catchUp(cooking(state, 60), 30 * MINUTE).served;
    };
    expect(sold(owning())).toBe(0);
    const simmering = cooking(owning('kitchen-big'), 60);
    stoveOf(simmering).job!.remainingMs = 20 * MINUTE;
    stockBrainBites(simmering, 50);
    expect(catchUp(simmering, 15 * MINUTE).served).toBeGreaterThan(10);
  });

  it('sells about as fast as the diner does with the player there', () => {
    const [here, away] = [createInitialState(5), createInitialState(5)];
    for (const state of [here, away]) stockBrainBites(state, 400);
    runTicks(here, 36_000);
    const { served } = catchUp(away, HOUR);
    expect(served / here.stats.zombiesServed).toBeGreaterThan(0.8);
    expect(served / here.stats.zombiesServed).toBeLessThan(1.3);
  });

  it('keeps the servings the zombies in the diner have ordered', () => {
    const state = noArrivals(createInitialState());
    stockBrainBites(state, 5);
    seatZombie(state);
    seatZombie(state);
    expect(catchUp(state, HOUR).served).toBe(3);
    expect(counterOf(state).dish?.servings).toBe(2);
    expect(state.customers).toHaveLength(2);
  });

  it('a finished pot stays on the stove while no counter will take it', () => {
    const state = noArrivals(createInitialState());
    finishedPot(state);
    counterOf(state).dish = { recipeId: 'fingerFries', servings: 1 };
    seatZombie(state).order = 'fingerFries'; // so the counter never empties
    catchUp(state, HOUR);
    expect(stoveOf(state).job).toBeDefined();
  });

  it('the game goes on as usual afterwards', () => {
    const state = cooking(createInitialState(2), 5);
    runTicks(state, 300); // the worker is at the stove
    catchUp(state, HOUR);
    stockBrainBites(state, 5);
    const { zombiesServed } = state.stats;
    runTicks(state, 1500);
    expect(state.stats.zombiesServed).toBeGreaterThan(zombiesServed);
  });
});
