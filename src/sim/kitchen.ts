import type { Check } from './check';
import { isStation, ofKind, type Counter, type PlacedItem, type Station } from './items';
import { TICK_MS } from './clock';
import { gainXp, spend } from './ledger';
import { itemById } from './occupancy';
import type { DishId } from './dishes';
import { RECIPES, type Dish, type Recipe, type RecipeId } from './recipes';
import { boosted, hasPower } from './bonuses';
import type { GameState } from './state';

/**
 * A dish being made on a station (stove or oven), with the servings its pot will hold. It is paid
 * for when queued; a free worker comes to cook it.
 */
export interface CookJob extends Omit<Dish, 'recipeId'> {
  /** Cooking is for cookbook recipes only; a secret dish is never cooked. */
  recipeId: RecipeId;
  /**
   * Cook time left. Counts down only while a worker is at the station, or by itself while it
   * simmers (see simmers). 0 = pot ready to carry.
   */
  remainingMs: number;
  /** The full cook time this dish started with. */
  totalMs: number;
}

export const isDone = (job: CookJob): boolean => job.remainingMs <= 0;

/** With Simmer, a dish needs no cook once this share of its cook time is done. */
const SIMMER_FROM = 0.5;

/** Whether a dish is cooking by itself, with no worker at the station (the Simmer node). */
export const simmers = (state: GameState, job: CookJob): boolean =>
  !isDone(job) && cookProgress(job) >= SIMMER_FROM && hasPower(state, 'simmer');

/** One tick of cooking; its XP comes when the dish is done. */
export function cookOneTick(state: GameState, job: CookJob): void {
  job.remainingMs = Math.max(0, job.remainingMs - TICK_MS);
  if (isDone(job)) gainXp(state, RECIPES[job.recipeId].xp);
}

/** Dishes that simmer cook on with no worker. Call before updateJobs, so no tick counts twice. */
export function updateKitchen(state: GameState): void {
  for (const item of state.items) {
    if (isStation(item) && item.job && simmers(state, item.job)) cookOneTick(state, item.job);
  }
}

/** How far along a dish is, from 0 (not started) to 1 (done). */
export function cookProgress(job: CookJob): number {
  return Math.min(1, 1 - job.remainingMs / job.totalMs);
}

/** Whether an item can be given a dish to cook right now: a station that is not in use. */
export function canTakeOrder(item: PlacedItem): boolean {
  return isStation(item) && !item.job;
}

/** The station with this id, if it still exists. */
export function stationById(state: GameState, id: number): Station | undefined {
  const item = itemById(state, id);
  return isStation(item) ? item : undefined;
}

export function stations(state: GameState): Station[] {
  return state.items.filter(isStation);
}

/** What making a dish takes and gives in this restaurant: the recipe's numbers with its bonuses. */
export interface DishTerms {
  cost: number;
  cookMs: number;
  servings: number;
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
    servings: Math.round(boosted(state, 'servings', recipe.servings)),
  };
}

export type CookResult =
  'ok' | 'notEquipment' | 'busy' | 'unknownRecipe' | 'wrongEquipment' | 'notEnoughCoins';

/** Whether `recipeId` could be started on `stationId` now: the station, or why not. */
export function cookCheck(
  state: GameState,
  stationId: number,
  recipeId: RecipeId,
): Check<CookResult, { station: Station }> {
  const station = stationById(state, stationId);
  if (!station) return { result: 'notEquipment' };
  if (station.job) return { result: 'busy' };
  if (!state.knownRecipes.includes(recipeId)) return { result: 'unknownRecipe' };
  if (RECIPES[recipeId].equipment !== station.kind) return { result: 'wrongEquipment' };
  if (state.coins < dishTerms(state, recipeId).cost) return { result: 'notEnoughCoins' };
  return { result: 'ok', station };
}

/** Pays for a dish and queues it on the station. See cookCheck for why it may refuse. */
export function startCooking(
  state: GameState,
  stationId: number,
  recipeId: RecipeId,
  cookMs: number | null = null,
): CookResult {
  const check = cookCheck(state, stationId, recipeId);
  if (check.result !== 'ok') return check.result;
  const { station } = check;
  const terms = dishTerms(state, recipeId, cookMs);
  spend(state, terms.cost);
  station.job = {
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
