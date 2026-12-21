import type { Customer } from './customers';
import { stockedCounters, type StockedCounter } from './kitchen';
import type { RecipeId } from './recipes';
import type { GameState } from './state';
import { jobKeys } from './workers';

/**
 * Orders: a zombie orders one dish when it sets off, claiming a serving of it across all counters
 * (not one counter). These count what is claimed and what is still spare.
 */

/** Whether a worker is already carrying this customer's food to it. */
export function foodOnTheWay(state: GameState, customer: Customer): boolean {
  return state.workers.some(
    (w) => w.carrying && w.task && jobKeys(w.task).includes(`serve:${customer.id}`),
  );
}

/**
 * For each dish on the counters, its servings there minus the customers still coming for it or
 * waiting for it: what no one has ordered yet (0 or less when every serving is claimed). A serving
 * a worker has picked up is off the counter and no longer counted against its customer.
 */
export function spareServings(state: GameState): Map<RecipeId, number> {
  const spare = new Map<RecipeId, number>();
  for (const { dish } of stockedCounters(state)) {
    spare.set(dish.recipeId, (spare.get(dish.recipeId) ?? 0) + dish.servings);
  }
  for (const c of state.customers) {
    const stillNeedsServing =
      (c.stage === 'arriving' || c.stage === 'waiting') && !foodOnTheWay(state, c);
    if (stillNeedsServing) spare.set(c.order, (spare.get(c.order) ?? 0) - 1);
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

/** Dishes on the counters with more servings than customers already coming for them. */
export function unclaimedDishes(state: GameState): RecipeId[] {
  return [...spareServings(state)].filter(([, left]) => left > 0).map(([id]) => id);
}
