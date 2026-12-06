import type { PlacedItem } from './items';
import { RECIPES, type Dish, type RecipeId } from './recipes';
import type { GameState } from './state';

/** A dish being made on a stove. `waiting` = paid for, no cook yet; `done` = pot ready to carry. */
export interface StoveJob {
  recipeId: RecipeId;
  stage: 'waiting' | 'cooking' | 'done';
  /** Cook time left. Counts down only while a worker is at the stove. */
  remainingMs: number;
}

export type CookResult = 'ok' | 'notAStove' | 'busy' | 'unknownRecipe' | 'notEnoughCoins';

/**
 * Pays for a dish and queues it on an idle stove. A free worker will come and cook it.
 * `cookMs` overrides the recipe's cook time (dev mode).
 */
export function startCooking(
  state: GameState,
  stoveId: number,
  recipeId: RecipeId,
  cookMs?: number,
): CookResult {
  const stove = state.items.find((i) => i.id === stoveId);
  if (!stove || stove.kind !== 'stove') return 'notAStove';
  if (stove.job) return 'busy';
  if (!state.knownRecipes.includes(recipeId)) return 'unknownRecipe';
  const recipe = RECIPES[recipeId];
  if (state.coins < recipe.cost) return 'notEnoughCoins';

  state.coins -= recipe.cost;
  stove.job = { recipeId, stage: 'waiting', remainingMs: cookMs ?? recipe.cookMs };
  return 'ok';
}

/** A counter takes a pot if it is empty or already holds the same dish. */
export function counterAccepts(counter: PlacedItem, recipeId: RecipeId): boolean {
  return counter.kind === 'counter' && (!counter.dish || counter.dish.recipeId === recipeId);
}

/** Puts a pot's servings on a counter (adding to the same dish if it is already there). */
export function stockCounter(counter: PlacedItem, dish: Dish): void {
  counter.dish = {
    recipeId: dish.recipeId,
    servings: (counter.dish?.servings ?? 0) + dish.servings,
  };
}
