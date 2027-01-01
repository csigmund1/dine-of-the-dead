import { dishInfo, type DishId } from './dishes';
import { FAVORITE_DRAW, FAVORITES } from './favorites';
import type { SimEvent } from './ledger';
import { SPECIAL_LOOKS, type Look } from './looks';
import { RECIPE_IDS, RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';

/**
 * Chef hats: mastery of a dish, by the servings of it that went out (see "Chef hats" in
 * docs/design.md). The first makes its pots bigger, the second draws its fans more strongly (or
 * raises its price, if no special loves it), the third fills the frenzy meter faster. A hat is kept once earned.
 */

/** How many hats each dish has; one without any is not in it. */
export type Hats = Partial<Record<DishId, number>>;

/** How many times the first hat's servings each hat takes. */
const HAT_STEPS = [1, 3, 8] as const;
export const MOST_HATS = HAT_STEPS.length;

export const HAT_POT = 1.2;
/** Replaces FAVORITE_DRAW for the dish's fans. */
export const HAT_DRAW = 5;
export const HAT_PRICE = 1.1;
export const HAT_POINTS = 2;

/**
 * The servings that earn each hat. A short dish takes more pots than a long one (30 of a 1-minute
 * dish, 4 of a 12-hour one), but far less time, so neither end of the menu is the best grind.
 */
export function hatTargets(id: RecipeId): number[] {
  const { cookMs, servings } = RECIPES[id];
  const pots = 30 * (cookMs / 60_000) ** -0.3;
  const first = Math.round((pots * servings) / 10) * 10;
  return HAT_STEPS.map((step) => first * step);
}

const TARGETS = Object.fromEntries(RECIPE_IDS.map((id) => [id, hatTargets(id)])) as Record<
  RecipeId,
  number[]
>;

export const hatsOf = ({ hats }: Pick<GameState, 'hats'>, dish: DishId): number => hats[dish] ?? 0;

/** Whether a special has this as its favorite. */
export const hasFans = (dish: DishId): boolean =>
  SPECIAL_LOOKS.some((look) => FAVORITES[look] === dish);

/** How many times as often a special comes while its favorite is on offer. */
export const favoriteDraw = (state: GameState, look: Look): number =>
  hatsOf(state, FAVORITES[look]) >= 2 ? HAT_DRAW : FAVORITE_DRAW;

/** What a serving sells for in this restaurant, before tips. */
export function servingPrice(state: GameState, dish: DishId): number {
  const { price } = dishInfo(dish);
  return hatsOf(state, dish) >= 2 && !hasFans(dish) ? price * HAT_PRICE : price;
}

export interface HatProgress {
  hats: number;
  served: number;
  /** The servings that earn the next hat; null with all of them. */
  next: number | null;
}

export function hatProgress(state: GameState, id: RecipeId): HatProgress {
  const hats = hatsOf(state, id);
  return { hats, served: state.stats.dishesServed[id] ?? 0, next: TARGETS[id][hats] ?? null };
}

/** Gives the hats that servings have earned, each reported as a 'hat' event. */
export function awardHats(state: GameState, events: SimEvent[]): void {
  for (const id of RECIPE_IDS) {
    const served = state.stats.dishesServed[id] ?? 0;
    for (let hats = hatsOf(state, id); served >= (TARGETS[id][hats] ?? Infinity); hats++) {
      state.hats[id] = hats + 1;
      events.push({ kind: 'hat', recipeId: id, hats: hats + 1 });
    }
  }
}
