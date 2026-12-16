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
import type { GameState } from './state';

/** One book on the cookbook shelf. */
export interface ShelfBook {
  id: BookId;
  /** 'owned', or whether it can be bought now and why not. */
  result: BuyBookResult;
  /** How many of its recipes are known. */
  learned: number;
}

/** Every cookbook, in order, for the shelf. */
export function cookbookShelf(state: GameState): ShelfBook[] {
  return BOOK_IDS.map((id) => ({
    id,
    result: buyBookCheck(state, id).result,
    learned: BOOKS[id].recipes.filter((r) => state.knownRecipes.includes(r)).length,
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
