import type { Check } from './check';
import { spareServings } from './customers';
import { isStocked, takeServings, type StockedCounter } from './kitchen';
import { itemOfKindById } from './occupancy';
import type { GameState } from './state';

/**
 * Throwing food out: the player empties a counter of the servings nobody has ordered. Orders claim
 * a dish across all counters, so a counter keeps only what the other counters can't cover: the
 * restaurant always has a serving for every zombie already coming for that dish. What is kept goes
 * the usual way, and the counter is free once it is served.
 */

/** How a counter's servings split: thrown out (nobody ordered them) and kept (ordered). */
export interface ThrowOutSplit {
  thrown: number;
  kept: number;
}

/** What throwing out this counter's food would throw away and keep. */
export function throwOutSplit(state: GameState, counter: StockedCounter): ThrowOutSplit {
  const { recipeId, servings } = counter.dish;
  const spare = Math.max(0, spareServings(state).get(recipeId) ?? 0);
  const thrown = Math.min(servings, spare);
  return { thrown, kept: servings - thrown };
}

export type ThrowOutResult = 'ok' | 'notCounter' | 'empty' | 'allOrdered';

/** Whether the food on `counterId` can be thrown out now: the counter and its split, or why not. */
export function throwOutCheck(
  state: GameState,
  counterId: number,
): Check<ThrowOutResult, { counter: StockedCounter } & ThrowOutSplit> {
  const counter = itemOfKindById(state, counterId, 'counter');
  if (!counter) return { result: 'notCounter' };
  if (!isStocked(counter)) return { result: 'empty' };
  const split = throwOutSplit(state, counter);
  if (split.thrown === 0) return { result: 'allOrdered' };
  return { result: 'ok', counter, ...split };
}

/**
 * Throws away the counter's unordered servings, but no more than `atMost` (what the player was asked
 * to confirm: more may have become spare since). See throwOutCheck for why it may refuse.
 */
export function throwOut(state: GameState, counterId: number, atMost = Infinity): ThrowOutResult {
  const check = throwOutCheck(state, counterId);
  if (check.result !== 'ok') return check.result;
  takeServings(check.counter, Math.min(check.thrown, atMost));
  return 'ok';
}
