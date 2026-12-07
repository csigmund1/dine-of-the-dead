import type { Check } from './check';
import { isStation, ofKind, type Counter, type PlacedItem, type Station } from './items';
import { spend } from './ledger';
import { itemById } from './occupancy';
import { RECIPES, type Dish, type Recipe, type RecipeId } from './recipes';
import type { GameState } from './state';

/** A dish being made on a station (stove or oven). It is paid for when queued; a free worker comes to cook it. */
export interface CookJob {
  recipeId: RecipeId;
  /** Cook time left. Counts down only while a worker is at the station. 0 = pot ready to carry. */
  remainingMs: number;
  /** The full cook time this dish started with. */
  totalMs: number;
}

export const isDone = (job: CookJob): boolean => job.remainingMs <= 0;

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

export type CookResult =
  'ok' | 'notEquipment' | 'busy' | 'unknownRecipe' | 'wrongEquipment' | 'notEnoughCoins';

/** Whether `recipeId` could be started on `stationId` now: the station and recipe, or why not. */
export function cookCheck(
  state: GameState,
  stationId: number,
  recipeId: RecipeId,
): Check<CookResult, { station: Station; recipe: Recipe }> {
  const station = stationById(state, stationId);
  if (!station) return { result: 'notEquipment' };
  if (station.job) return { result: 'busy' };
  if (!state.knownRecipes.includes(recipeId)) return { result: 'unknownRecipe' };
  const recipe: Recipe = RECIPES[recipeId];
  if (recipe.equipment !== station.kind) return { result: 'wrongEquipment' };
  if (state.coins < recipe.cost) return { result: 'notEnoughCoins' };
  return { result: 'ok', station, recipe };
}

export interface CookOption {
  id: RecipeId;
  /** 'ok' if it can be cooked now; otherwise why not (e.g. 'notEnoughCoins'). */
  result: CookResult;
  /** How long it will take on this station. */
  cookMs: number;
}

/**
 * The known recipes this station can make, for a menu. `cookMs` overrides every cook time
 * (dev mode); pass the same value to startCooking.
 */
export function cookOptions(
  state: GameState,
  stationId: number,
  cookMs: number | null = null,
): CookOption[] {
  return state.knownRecipes
    .map((id) => ({
      id,
      result: cookCheck(state, stationId, id).result,
      cookMs: cookMs ?? RECIPES[id].cookMs,
    }))
    .filter((o) => o.result !== 'wrongEquipment');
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
  const { station, recipe } = check;
  spend(state, recipe.cost);
  const totalMs = cookMs ?? recipe.cookMs;
  station.job = { recipeId, remainingMs: totalMs, totalMs };
  return 'ok';
}

/** A counter takes a pot if it is empty or already holds the same dish. */
export function counterAccepts(counter: Counter, recipeId: RecipeId): boolean {
  return !counter.dish || counter.dish.recipeId === recipeId;
}

/** Puts a pot's servings on a counter (adding to the same dish if it is already there). */
export function stockCounter(counter: Counter, dish: Dish): void {
  counter.dish = {
    recipeId: dish.recipeId,
    servings: (counter.dish?.servings ?? 0) + dish.servings,
  };
}

/** Takes one serving off a counter (clearing it when the last one goes); returns its dish. */
export function takeServing(counter: Counter): RecipeId | null {
  const recipeId = counter.dish?.recipeId ?? null;
  return takeServings(counter, 1) > 0 ? recipeId : null;
}

/** Takes up to `count` servings off a counter (clearing it when the last go); returns how many. */
export function takeServings(counter: Counter, count: number): number {
  const dish = counter.dish;
  if (!dish) return 0;
  const taken = Math.min(count, dish.servings);
  dish.servings -= taken;
  if (dish.servings <= 0) delete counter.dish;
  return taken;
}

/** A counter with food on it. */
export type StockedCounter = Counter & { dish: Dish };

export function stockedCounters(state: GameState): StockedCounter[] {
  return state.items
    .filter(ofKind('counter'))
    .filter((c): c is StockedCounter => c.dish !== undefined);
}
