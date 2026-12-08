import type { StationKind } from './items';
/** Every recipe in the game. Numbers are first-pass tuning values (see docs/design.md). */
export const RECIPES = {
  brainBites: {
    name: 'Brain Bites',
    level: 1,
    equipment: 'stove',
    cost: 10,
    cookMs: 60_000,
    servings: 8,
    price: 2,
    xp: 1,
  },
  fingerFries: {
    name: 'Finger Fries',
    level: 2,
    equipment: 'stove',
    cost: 40,
    cookMs: 10 * 60_000,
    servings: 20,
    price: 3,
    xp: 4,
  },
  gutbucketStew: {
    name: 'Gutbucket Stew',
    level: 4,
    equipment: 'stove',
    cost: 150,
    cookMs: 60 * 60_000,
    servings: 60,
    price: 4,
    xp: 15,
  },
  eyeballPie: {
    name: 'Eyeball Pie',
    level: 6,
    equipment: 'oven',
    cost: 500,
    cookMs: 4 * 60 * 60_000,
    servings: 150,
    price: 5,
    xp: 50,
  },
} as const satisfies Record<string, Recipe>;

export interface Recipe {
  name: string;
  /** Restaurant level at which it can be learned. */
  level: number;
  /** The kind of equipment it is cooked on. */
  equipment: StationKind;
  cost: number;
  cookMs: number;
  servings: number;
  /** Base price per serving, before tips. */
  price: number;
  /** XP for finishing one pot. */
  xp: number;
}

export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[];
export const STARTING_RECIPES: readonly RecipeId[] = ['brainBites'];

/** A cooked dish: a pot on its way to a counter, or the servings sitting on one. */
export interface Dish {
  recipeId: RecipeId;
  servings: number;
}
