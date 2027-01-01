import type { Check } from './check';
import { isStove, ofKind, type Counter, type Stove } from './items';
import { TICK_MS } from './clock';
import { gainXp, spend } from './ledger';
import { countDish } from './stats';
import { itemOfKindById } from './occupancy';
import type { DishId } from './dishes';
import { RECIPES, type Dish, type Recipe, type RecipeId } from './recipes';
import { HAT_POT, hatsOf, servingPrice } from './hats';
import { boosted, hasPower } from './bonuses';
import type { GameState } from './state';

/**
 * A dish being made on a stove, with the servings its pot will hold. It is paid
 * for when queued; a free worker comes to cook it.
 */
export interface CookJob extends Omit<Dish, 'recipeId'> {
  /** Cooking is for cookbook recipes only; a secret dish is never cooked. */
  recipeId: RecipeId;
  /**
   * Cook time left. Counts down only while a worker is at the stove, or by itself while it
   * simmers (see simmers). 0 = pot ready to carry.
   */
  remainingMs: number;
  /** The full cook time this dish started with. */
  totalMs: number;
}

export const isDone = (job: CookJob): boolean => job.remainingMs <= 0;

/** With Simmer, a dish needs no cook once this share of its cook time is done. */
const SIMMER_FROM = 0.5;

/** Whether a dish is cooking by itself, with no worker at the stove (the Simmer node). */
export const simmers = (state: GameState, job: CookJob): boolean =>
  !isDone(job) && cookProgress(job) >= SIMMER_FROM && hasPower(state, 'simmer');

/** Cooks a dish for a while, by default a tick; its XP comes when it is done. */
export function cook(state: GameState, job: CookJob, ms = TICK_MS): void {
  job.remainingMs = Math.max(0, job.remainingMs - ms);
  if (!isDone(job)) return;
  gainXp(state, RECIPES[job.recipeId].xp);
  countDish(state, job.recipeId);
}

/** Dishes that simmer cook on with no worker. Call before updateJobs, so no tick counts twice. */
export function updateKitchen(state: GameState): void {
  for (const item of state.items) {
    if (isStove(item) && item.job && simmers(state, item.job)) cook(state, item.job);
  }
}

/** How far along a dish is, from 0 (not started) to 1 (done). */
export function cookProgress(job: CookJob): number {
  return Math.min(1, 1 - job.remainingMs / job.totalMs);
}

/** Whether a stove can be given a dish to cook right now. */
export const canTakeOrder = (stove: Stove): boolean => !stove.job;

export function stoves(state: GameState): Stove[] {
  return state.items.filter(isStove);
}

/** What making a dish takes and gives in this restaurant: the recipe's numbers with its bonuses. */
export interface DishTerms {
  cost: number;
  cookMs: number;
  servings: number;
  /** What a serving sells for, before tips. */
  price: number;
}

/** `cookMs` stands in for the recipe's cook time (dev mode); bonuses count on it too. */
export function dishTerms(
  state: GameState,
  recipeId: RecipeId,
  cookMs: number | null = null,
): DishTerms {
  const recipe: Recipe = RECIPES[recipeId];
  return {
    cost: Math.round(boosted(state, 'dishCost', recipe.cost)),
    cookMs: Math.round(boosted(state, 'cookTime', cookMs ?? recipe.cookMs)),
    servings: Math.round(
      boosted(state, 'servings', recipe.servings) * (hatsOf(state, recipeId) >= 1 ? HAT_POT : 1),
    ),
    price: servingPrice(state, recipeId),
  };
}

export type CookResult = 'ok' | 'notStove' | 'busy' | 'unknownRecipe' | 'notEnoughCoins';

/** Whether `recipeId` could be started on `stoveId` now: the stove, or why not. */
export function cookCheck(
  state: GameState,
  stoveId: number,
  recipeId: RecipeId,
): Check<CookResult, { stove: Stove }> {
  const stove = itemOfKindById(state, stoveId, 'stove');
  if (!stove) return { result: 'notStove' };
  if (stove.job) return { result: 'busy' };
  if (!state.knownRecipes.includes(recipeId)) return { result: 'unknownRecipe' };
  if (state.coins < dishTerms(state, recipeId).cost) return { result: 'notEnoughCoins' };
  return { result: 'ok', stove };
}

/** Pays for a dish and queues it on the stove. See cookCheck for why it may refuse. */
export function startCooking(
  state: GameState,
  stoveId: number,
  recipeId: RecipeId,
  cookMs: number | null = null,
): CookResult {
  const check = cookCheck(state, stoveId, recipeId);
  if (check.result !== 'ok') return check.result;
  const { stove } = check;
  const terms = dishTerms(state, recipeId, cookMs);
  spend(state, terms.cost, 'dish');
  stove.job = {
    recipeId,
    remainingMs: terms.cookMs,
    totalMs: terms.cookMs,
    servings: terms.servings,
  };
  return 'ok';
}

/** A counter takes a pot if it is empty or already holds the same dish. */
export function counterAccepts(counter: Counter, recipeId: DishId): boolean {
  return !counter.dish || counter.dish.recipeId === recipeId;
}

/** Puts a pot's servings on a counter (adding to the same dish if it is already there). */
export function stockCounter(counter: Counter, dish: Dish): void {
  counter.dish = {
    recipeId: dish.recipeId,
    servings: (counter.dish?.servings ?? 0) + dish.servings,
  };
}

/**
 * Takes `count` servings off a counter (clearing it when the last one goes); returns its dish, or
 * null if it held none.
 */
export function takeServings(counter: Counter, count = 1): DishId | null {
  const dish = counter.dish;
  if (!dish) return null;
  dish.servings -= count;
  if (dish.servings <= 0) delete counter.dish;
  return dish.recipeId;
}

/** A counter with food on it. */
export type StockedCounter = Counter & { dish: Dish };

export const isStocked = (counter: Counter): counter is StockedCounter =>
  counter.dish !== undefined;

export function stockedCounters(state: GameState): StockedCounter[] {
  return state.items.filter(ofKind('counter')).filter(isStocked);
}
