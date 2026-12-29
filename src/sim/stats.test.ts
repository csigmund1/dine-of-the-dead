import { describe, expect, it } from 'vitest';
import { startCooking } from './kitchen';
import { grantCoins } from './ledger';
import { serveCustomer } from './customers';
import { sellItem } from './sell';
import { buyItem } from './shop';
import { createInitialState, runTicks } from './state';
import { countDish, mostCooked, newStats, totalCooked } from './stats';
import { finishedPot, noArrivals, oneSeat, rich, runUntil, seatZombie, stoveOf } from './testUtils';

describe('lifetime stats', () => {
  it('start at nothing, and time alone changes none of them', () => {
    const state = noArrivals(createInitialState());
    runTicks(state, 100);
    expect(state.stats).toEqual(newStats());
  });

  it('count what a zombie pays, and how much of it was the tip', () => {
    const state = noArrivals(oneSeat(createInitialState()));
    state.workers = [];
    const before = state.coins;
    serveCustomer(state, seatZombie(state));
    expect(state.stats).toMatchObject({ zombiesServed: 1, platesServed: 1, coinsEarned: 0 });
    runUntil(state, () => state.stats.coinsEarned > 0);
    const { coinsEarned, tips, biggestPayment } = state.stats;
    expect(coinsEarned).toBe(state.coins - before);
    expect(biggestPayment).toBe(coinsEarned);
    expect(tips).toBeGreaterThan(0);
    expect(tips).toBeLessThan(coinsEarned);
  });

  it('keep the biggest payment when a smaller one follows', () => {
    const state = noArrivals(createInitialState());
    state.workers = [];
    const glutton = seatZombie(state);
    Object.assign(glutton, { kind: 'glutton', servings: 10 });
    serveCustomer(state, glutton);
    runUntil(state, () => state.stats.coinsEarned > 0);
    const big = state.stats.biggestPayment;
    runUntil(state, () => state.customers.length === 0);
    serveCustomer(state, seatZombie(state));
    runUntil(state, () => state.stats.coinsEarned > big);
    expect(state.stats).toMatchObject({ biggestPayment: big, zombiesServed: 2, platesServed: 11 });
  });

  it('count every coin spent, and those spent on dishes', () => {
    const state = noArrivals(rich());
    const start = state.coins;
    startCooking(state, stoveOf(state).id, 'brainBurger');
    const onDishes = start - state.coins;
    expect(onDishes).toBeGreaterThan(0);
    buyItem(state, 'chair');
    expect(state.stats.spentOnDishes).toBe(onDishes);
    expect(state.stats.coinsSpent).toBe(start - state.coins);
  });

  it('do not count sold furniture or dev coins as earned', () => {
    const state = noArrivals(rich());
    const chair = buyItem(state, 'chair');
    if (typeof chair === 'string') throw new Error(chair);
    const { coinsSpent } = state.stats;
    expect(sellItem(state, chair.id)).toBe('ok');
    grantCoins(state, 100);
    expect(state.stats).toMatchObject({ coinsEarned: 0, coinsSpent });
  });

  it('count a dish once, when its pot is done', () => {
    const state = noArrivals(rich());
    startCooking(state, stoveOf(state).id, 'brainBurger', 3000);
    runTicks(state, 5);
    expect(state.stats.dishesCooked).toEqual({});
    runUntil(state, () => totalCooked(state.stats) > 0);
    runTicks(state, 200);
    expect(state.stats.dishesCooked).toEqual({ brainBurger: 1 });
    finishedPot(state); // already done, so it was counted when it finished
    runTicks(state, 50);
    expect(totalCooked(state.stats)).toBe(1);
  });

  it('know the dish cooked most often', () => {
    const state = createInitialState();
    expect(mostCooked(state.stats)).toBeNull();
    countDish(state, 'fingerFries');
    countDish(state, 'brainBurger');
    countDish(state, 'fingerFries');
    expect(mostCooked(state.stats)).toEqual({ recipeId: 'fingerFries', times: 2 });
    expect(totalCooked(state.stats)).toBe(3);
  });
});
