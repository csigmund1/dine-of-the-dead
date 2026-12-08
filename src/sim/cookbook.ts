import { RECIPE_IDS, RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';

/** One line of the cookbook. Locked recipes are listed too; the screen shows how to unlock them. */
export interface CookbookEntry {
  id: RecipeId;
  /** Whether the restaurant knows it (and so can cook it). */
  known: boolean;
  /** How long it takes to cook. */
  cookMs: number;
}

/**
 * Every recipe in the game, in recipe-table order. `cookMs` overrides every cook time (dev mode),
 * as in cookOptions, so the cookbook agrees with the cook menu.
 */
export function cookbook(state: GameState, cookMs: number | null = null): CookbookEntry[] {
  return RECIPE_IDS.map((id) => ({
    id,
    known: state.knownRecipes.includes(id),
    cookMs: cookMs ?? RECIPES[id].cookMs,
  }));
}
