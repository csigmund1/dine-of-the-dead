import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { createCustomer, EAT_MS, PATIENCE_MS, sendAway, type Customer } from './customers';
import { itemOfKind, noArrivals, runUntil, stockBrainBites, ticksFor } from './testUtils';
import { atLevel } from './testUtils';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { discoverDish } from './secretDishes';
import { CHEF_COUNTER_WAIT_MS, CHEF_POT_SERVINGS, chefPot, freeCounter } from './wanderingChef';

/** A game at `level` with no arrivals and one seat, and the Chef seated at it with `pot`. */
function withChef(
  level: number,
  pot: { dish: 'brainWellington'; servings: number } | null,
): {
  state: GameState;
  chef: Customer;
} {
  const state = noArrivals(atLevel(createInitialState(), level));
  state.workers = [];
  const chair = itemOfKind(state, 'chair');
  const chef = createCustomer({
    id: 900,
    chairId: chair.id,
    order: 'brainBurger',
    kind: 'wandering-chef',
    pos: chair.tile,
    pot,
  });
  chef.stage = 'waiting';
  state.customers.push(chef);
  return { state, chef };
}

describe('the pot a Chef brings', () => {
  it('is a random secret dish unlocked at this level, with 10–80 servings, and is discovered', () => {
    const state = atLevel(createInitialState(), 4);
    const pot = chefPot(state);
    expect(pot?.dish).toBe('brainWellington'); // the only one unlocked at level 4
    expect(state.discoveredDishes).toEqual(['brainWellington']);
    const sizes = Array.from({ length: 300 }, () => chefPot(state)!.servings);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(CHEF_POT_SERVINGS.min);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(CHEF_POT_SERVINGS.max);
  });

  it('is put on a free counter as the Chef sits down, and sells from there', () => {
    const { state, chef } = withChef(4, { dish: 'brainWellington', servings: 30 });
    expect(freeCounter(state)).toBeDefined();
    tick(state);
    expect(chef.pot).toBeNull();
    expect(itemOfKind(state, 'counter').dish).toEqual({
      recipeId: 'brainWellington',
      servings: 30,
    });
  });

  it('waits in the Chef while no counter is free, then goes on the first one that frees up', () => {
    const { state, chef } = withChef(4, { dish: 'brainWellington', servings: 30 });
    const counter = itemOfKind(state, 'counter');
    stockBrainBites(state, 8); // every counter taken
    tick(state);
    expect(chef.pot).not.toBeNull();
    expect(counter.dish?.recipeId).toBe('brainBurger');
    delete counter.dish; // the food is used up
    tick(state);
    expect(chef.pot).toBeNull();
    expect(counter.dish).toEqual({ recipeId: 'brainWellington', servings: 30 });
  });

  it('keeps the Chef waiting for food while it holds its pot, past its patience', () => {
    const { state, chef } = withChef(4, { dish: 'brainWellington', servings: 30 });
    stockBrainBites(state, 8); // no free counter, so the pot stays in the Chef
    runTicks(state, ticksFor(PATIENCE_MS) + 10);
    expect(state.customers).toContain(chef);
    expect(chef.stage).toBe('waiting');
    expect(chef.pot).not.toBeNull();
  });

  it('after eating, waits up to 5 minutes for a counter, then leaves with the pot', () => {
    const { state, chef } = withChef(4, { dish: 'brainWellington', servings: 30 });
    stockBrainBites(state, 8); // no free counter
    chef.stage = 'eating';
    chef.eatingMs = EAT_MS - TICK_MS; // the next tick finishes eating
    tick(state);
    expect(chef.stage).toBe('awaitingCounter');
    runUntil(state, () => chef.stage === 'leaving', ticksFor(CHEF_COUNTER_WAIT_MS) + 5);
    expect(chef.stage).toBe('leaving');
    expect(chef.pot).not.toBeNull(); // taken away, never placed
    expect(itemOfKind(state, 'counter').dish?.recipeId).toBe('brainBurger');
  });
});

describe('sending the Chef away', () => {
  it('takes its pot, and the discovery stays', () => {
    const { state, chef } = withChef(4, { dish: 'brainWellington', servings: 30 });
    discoverDish(state, 'brainWellington');
    stockBrainBites(state, 8);
    expect(sendAway(state, chef.id)).toBe('ok');
    expect(chef.pot).toBeNull();
    expect(chef.stage).toBe('leaving');
    expect(state.discoveredDishes).toEqual(['brainWellington']);
  });

  it('says why not for a zombie that is not a Chef, one already leaving, or one eating', () => {
    const { state, chef } = withChef(4, null);
    const zombie = createCustomer({ id: 901, chairId: null, order: 'brainBurger' });
    state.customers.push(zombie);
    expect(sendAway(state, zombie.id)).toBe('notAChef');
    chef.stage = 'eating';
    expect(sendAway(state, chef.id)).toBe('eating');
    chef.stage = 'leaving';
    expect(sendAway(state, chef.id)).toBe('leaving');
  });
});
