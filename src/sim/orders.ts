import type { Customer } from './customers';
import { stockedCounters, type StockedCounter } from './kitchen';
import type { RecipeId } from './recipes';
import type { GameState } from './state';
import { jobKeys } from './workers';

/**
 * Orders: a zombie orders one dish when it sets off, claiming its servings of it across all
 * counters (not one counter). These count what is claimed and what is still spare.
 */

/** How many of this customer's servings a worker is already carrying for it. */
export function servingsOnTheWay(state: GameState, customer: Customer): number {
  const waiter = state.workers.find(
    (w) => w.task && jobKeys(w.task).includes(`serve:${customer.id}`),
  );
  if (waiter?.task?.kind !== 'serve' || waiter.carrying?.kind !== 'serving') return 0;
  // With food for two zombies (Two Hands), one serving each.
  return waiter.task.nextCustomerId === null ? waiter.carrying.count : 1;
}

/** Whether a worker is already carrying food to this customer. */
export const foodOnTheWay = (state: GameState, customer: Customer): boolean =>
  servingsOnTheWay(state, customer) > 0;

/**
 * For each dish on the counters, its servings there minus those the customers coming or
 * waiting for it ordered: what no one has ordered yet (0 or less when every serving is claimed). A serving
 * a worker has picked up is off the counter and no longer counted against its customer.
 */
export function spareServings(state: GameState): Map<RecipeId, number> {
  const spare = new Map<RecipeId, number>();
  for (const { dish } of stockedCounters(state)) {
    spare.set(dish.recipeId, (spare.get(dish.recipeId) ?? 0) + dish.servings);
  }
  for (const c of state.customers) {
    if (c.stage !== 'arriving' && c.stage !== 'waiting') continue;
    const stillNeeded = c.servings - servingsOnTheWay(state, c);
    spare.set(c.order, (spare.get(c.order) ?? 0) - stillNeeded);
  }
  return spare;
}

/**
 * How many of this counter's servings no one has ordered. Orders claim a dish across all counters,
 * so what is spare may all be here, up to what the counter holds.
 */
export function unorderedOn(state: GameState, { dish }: StockedCounter): number {
  return Math.min(dish.servings, Math.max(0, spareServings(state).get(dish.recipeId) ?? 0));
}

/** Dishes on the counters with more servings than the customers already coming ordered. */
export function unclaimedDishes(state: GameState): RecipeId[] {
  return [...spareServings(state)].filter(([, left]) => left > 0).map(([id]) => id);
}
