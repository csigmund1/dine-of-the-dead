import { SHOP, type ItemKind } from './items';
import { RECIPE_IDS, RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';

/**
 * The restaurant's level comes from its total XP. Each level costs more than the last: going
 * from level L to L+1 takes LEVEL_XP_STEP × L² XP (10, 40, 90, 160, …), so level 2 comes after
 * about one pot of Brain Bites cooked and served.
 */
export const LEVEL_XP_STEP = 10;

/** Brains granted on reaching each new level. */
export const BRAINS_PER_LEVEL = 1;

/**
 * The level at which each worker slot opens: the 1st (the starting worker) at level 1, the 2nd at
 * level 2, and so on. Its length is the most workers a restaurant can have.
 */
export const STAFF_SLOT_LEVELS = [1, 2, 3, 5] as const;

/** Total XP needed to reach `level` (level 1 needs none). */
export function xpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  // The sum of LEVEL_XP_STEP × k² for k = 1 … n.
  return (LEVEL_XP_STEP * n * (n + 1) * (2 * n + 1)) / 6;
}

/** The level reached with `xp` total XP. */
export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

/** XP still missing for the next level. */
export const xpToNextLevel = (state: GameState): number => xpForLevel(state.level + 1) - state.xp;

/** What reaching a level brings. */
export interface Unlocks {
  brains: number;
  recipes: RecipeId[];
  /** Items the shop starts selling at this level. */
  items: ItemKind[];
  /** Whether one more worker can be hired from this level on. */
  staffSlot: boolean;
}

export function unlocksAt(level: number): Unlocks {
  return {
    brains: BRAINS_PER_LEVEL,
    recipes: RECIPE_IDS.filter((id) => RECIPES[id].level === level),
    items: (Object.keys(SHOP) as ItemKind[]).filter((kind) => SHOP[kind].level === level),
    staffSlot: (STAFF_SLOT_LEVELS as readonly number[]).includes(level),
  };
}
