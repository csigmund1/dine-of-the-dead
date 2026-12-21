import type { Check } from './check';
import { ofKind, type Counter } from './items';
import { stockCounter } from './kitchen';
import { pickRandom, randomWhole } from './random';
import { discoverDish, secretDishesUnlockedAt, type SecretDishId } from './secretDishes';
import type { Customer } from './customers';
import type { GameState } from './state';

/**
 * The Wandering Chef (see "The Wandering Chef" in docs/design.md): a VIP that walks in carrying a
 * pot of a secret dish. The pot goes on a free counter as the Chef sits, and sells like any food.
 * With no free counter, the pot waits in a bubble over the Chef until one frees up.
 */

/** How many servings are in the Chef's pot, at random. */
export const CHEF_POT_SERVINGS = { min: 10, max: 80 } as const;

/** How long the Chef waits, after it has finished eating, for a counter to free up for its pot. */
export const CHEF_COUNTER_WAIT_MS = 5 * 60_000;

export interface Pot {
  dish: SecretDishId;
  servings: number;
}

/** The pot a Chef walking in carries: a random secret dish unlocked at this level, discovered or not. */
export function chefPot(state: GameState): Pot | undefined {
  const dish = pickRandom(state, secretDishesUnlockedAt(state.level));
  if (!dish) return undefined;
  const servings = randomWhole(state, CHEF_POT_SERVINGS.min, CHEF_POT_SERVINGS.max);
  discoverDish(state, dish);
  return { dish, servings };
}

/** The first counter with nothing on it, by id. */
export const freeCounter = (state: GameState): Counter | undefined =>
  state.items.filter(ofKind('counter')).find((c) => !c.dish);

/** Puts a pot on a free counter; returns whether it did. */
export function placePot(state: GameState, pot: Pot): boolean {
  const counter = freeCounter(state);
  if (!counter) return false;
  stockCounter(counter, { recipeId: pot.dish, servings: pot.servings });
  return true;
}

export type SendAwayResult = 'ok' | 'notAChef' | 'leaving' | 'eating';

/**
 * Whether the Chef can be sent away now, and why not: it has not started eating, and has not
 * already left. Nothing changes.
 */
export function sendAwayCheck(
  state: GameState,
  customerId: number,
): Check<SendAwayResult, { customer: Customer }> {
  const customer = state.customers.find((c) => c.id === customerId);
  if (customer?.kind !== 'wandering-chef') return { result: 'notAChef' };
  if (customer.stage === 'leaving') return { result: 'leaving' };
  if (customer.stage === 'eating') return { result: 'eating' };
  return { result: 'ok', customer };
}
