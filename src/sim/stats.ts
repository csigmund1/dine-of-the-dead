import type { DishId } from './dishes';
import { RECIPE_IDS, type RecipeId } from './recipes';
import type { GameState } from './state';

/**
 * What the diner has done since it opened, for the scrapbook's Stats page. Only counted: nothing here
 * changes play. (The time played is `simTimeMs`.)
 */
export interface LifetimeStats {
  /** What zombies paid, tips and all. Sold furniture and dev mode's coins are not earned. */
  coinsEarned: number;
  /** The part of it that was tips. Not rounded: a tip may be a fraction of a coin. */
  tips: number;
  /** The most one zombie paid. */
  biggestPayment: number;
  coinsSpent: number;
  spentOnDishes: number;
  zombiesServed: number;
  /** A Glutton gets several. */
  platesServed: number;
  /** Pots finished, by recipe. */
  dishesCooked: Partial<Record<RecipeId, number>>;
  /** Servings handed to zombies, by dish. */
  dishesServed: Partial<Record<DishId, number>>;
}

export const newStats = (): LifetimeStats => ({
  coinsEarned: 0,
  tips: 0,
  biggestPayment: 0,
  coinsSpent: 0,
  spentOnDishes: 0,
  zombiesServed: 0,
  platesServed: 0,
  dishesCooked: {},
  dishesServed: {},
});

/** Counts what a zombie paid: whole `coins`, of which `tip` was its tip. */
export function countPayment({ stats }: GameState, coins: number, tip: number): void {
  stats.coinsEarned += coins;
  stats.tips += tip;
  stats.biggestPayment = Math.max(stats.biggestPayment, coins);
}

export function countSpent({ stats }: GameState, coins: number, isDish: boolean): void {
  stats.coinsSpent += coins;
  if (isDish) stats.spentOnDishes += coins;
}

export function countDish({ stats: { dishesCooked } }: GameState, recipeId: RecipeId): void {
  dishesCooked[recipeId] = (dishesCooked[recipeId] ?? 0) + 1;
}

export function countServed(
  { stats }: GameState,
  { order, servings }: { order: DishId; servings: number },
): void {
  stats.zombiesServed++;
  stats.platesServed += servings;
  stats.dishesServed[order] = (stats.dishesServed[order] ?? 0) + servings;
}

export const totalCooked = ({ dishesCooked }: LifetimeStats): number =>
  Object.values(dishesCooked).reduce((sum, times) => sum + times, 0);

/** The dish cooked most often (of two as often, the one first on the menu), or null before the first. */
export function mostCooked({
  dishesCooked,
}: LifetimeStats): { recipeId: RecipeId; times: number } | null {
  let most: { recipeId: RecipeId; times: number } | null = null;
  for (const recipeId of RECIPE_IDS) {
    const times = dishesCooked[recipeId] ?? 0;
    if (times > (most?.times ?? 0)) most = { recipeId, times };
  }
  return most;
}
