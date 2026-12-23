import { BOOK_IDS, BOOKS, type BookId } from './books';
import {
  canTakeOrder,
  cookCheck,
  dishTerms,
  stations,
  type CookResult,
  type DishTerms,
} from './kitchen';
import type { Station } from './items';
import { RECIPES, type RecipeId } from './recipes';
import { buyBookCheck, type BuyBookResult } from './shop';
import { SECRET_BOOK_ID, SECRET_DISH_IDS, SECRET_DISHES, type SecretDishId } from './secretDishes';
import type { GameState } from './state';

/** One book on the bookcase: a cookbook owned or on sale, or the Necronomicuisine. */
export interface ShelfBook {
  id: BookId | typeof SECRET_BOOK_ID;
  /** 'owned', or whether the player can pay for it; 'secret' for the Necronomicuisine. */
  result: Exclude<BuyBookResult, 'needsLevel'> | 'secret';
  /** How many of its recipes are known (the secret dishes discovered, for the Necronomicuisine). */
  learned: number;
}

/**
 * The books on the bookcase, in order: those owned or on sale, then the Necronomicuisine once one
 * of its dishes is found. A book not on sale yet is left out, so the player doesn't know of it.
 */
export function cookbookShelf(state: GameState): ShelfBook[] {
  const shelf = BOOK_IDS.flatMap((id): ShelfBook[] => {
    const { result } = buyBookCheck(state, id);
    if (result === 'needsLevel') return [];
    const learned = BOOKS[id].recipes.filter((r) => state.knownRecipes.includes(r)).length;
    return [{ id, result, learned }];
  });
  const found = state.discoveredDishes.length;
  return found > 0 ? [...shelf, { id: SECRET_BOOK_ID, result: 'secret', learned: found }] : shelf;
}

/** Whether the player has a book (rather than it being on sale). */
export const isOwned = ({ result }: ShelfBook): boolean =>
  result === 'owned' || result === 'secret';

/** One secret dish in the Necronomicuisine. Its name and picture show once discovered. */
export interface SecretEntry {
  id: SecretDishId;
  name: string;
  price: number;
  /** The restaurant level from which the Wandering Chef may bring it. */
  level: number;
  discovered: boolean;
}

/** The Necronomicuisine's dishes, in book order. */
export function secretPages(state: GameState): SecretEntry[] {
  return SECRET_DISH_IDS.map((id) => ({
    id,
    ...SECRET_DISHES[id],
    discovered: state.discoveredDishes.includes(id),
  }));
}

/** Why a recipe can't be cooked from the cookbook: cookCheck's reasons, or no free station. */
export type CookNowResult = CookResult | 'noFreeStation';

/**
 * One recipe in an open cookbook, with what it takes and gives now. Locked recipes are listed too,
 * with the level that teaches them.
 */
export interface CookbookEntry extends DishTerms {
  id: RecipeId;
  /** Whether the restaurant knows it (and so can cook it). */
  known: boolean;
  /** Whether it can be started now on the station, and why not. */
  cook: CookNowResult;
  /** The station it would be cooked on, when there is one. */
  stationId: number | null;
}

/**
 * A book's recipes, in page order. With `stationId` (the player tapped a stove or oven) each is
 * cooked there; without it, on the first free station of its kind. `cookMs` overrides every cook
 * time (dev mode); pass the same value to startCooking.
 */
export function cookbookPages(
  state: GameState,
  book: BookId,
  cookMs: number | null = null,
  stationId: number | null = null,
): CookbookEntry[] {
  return BOOKS[book].recipes.map((id) => {
    const station = stationId ?? freeStationFor(state, id)?.id ?? null;
    return {
      id,
      known: state.knownRecipes.includes(id),
      ...dishTerms(state, id, cookMs),
      cook: station === null ? 'noFreeStation' : cookCheck(state, station, id).result,
      stationId: station,
    };
  });
}

/** The first idle station of the kind a recipe is cooked on. */
function freeStationFor(state: GameState, id: RecipeId): Station | undefined {
  const { equipment } = RECIPES[id];
  return stations(state).find((s) => s.kind === equipment && canTakeOrder(s));
}
