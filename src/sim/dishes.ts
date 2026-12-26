import { RECIPE_IDS, RECIPES, type RecipeId } from './recipes';
import { SECRET_DISH_IDS, SECRET_DISHES, type SecretDishId } from './secretDishes';
import type { GameState } from './state';

/**
 * Any dish that can be on a counter or ordered: a recipe from a cookbook, or a secret dish the
 * Wandering Chef brings (secret dishes are never cooked).
 */
export type DishId = RecipeId | SecretDishId;

/** Every dish id: the recipes and the secret dishes. */
export const DISH_IDS: readonly DishId[] = [...RECIPE_IDS, ...SECRET_DISH_IDS];

export const isSecretDish = (id: DishId): id is SecretDishId => id in SECRET_DISHES;

/** Whether the player knows what a dish is: its recipe is learned, or the secret dish was found. */
export const knowsDish = (
  { knownRecipes, discoveredDishes }: Pick<GameState, 'knownRecipes' | 'discoveredDishes'>,
  id: DishId,
): boolean => (isSecretDish(id) ? discoveredDishes.includes(id) : knownRecipes.includes(id));

/** A dish's name and price per serving, whichever book it comes from. */
export function dishInfo(id: DishId): { name: string; price: number } {
  return isSecretDish(id) ? SECRET_DISHES[id] : RECIPES[id];
}
