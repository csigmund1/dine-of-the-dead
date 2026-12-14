import { RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';

/**
 * The cookbooks. A book goes on sale at its level and is bought with coins; the Graveyard Grill is
 * owned from the start. An owned book teaches each of its recipes on reaching the recipe's level
 * (at once for levels already reached). Numbers are first-pass tuning values (docs/design.md).
 */
export const BOOKS = {
  graveyardGrill: {
    name: 'The Graveyard Grill',
    theme: 'Burgers and fast food',
    level: 1,
    price: 0,
    recipes: [
      'brainBurger',
      'fingerFries',
      'wormHotdog',
      'toenailChips',
      'batWingNuggets',
      'fangedBurger',
      'ghostPepperPoppers',
      'zombieMeatballSub',
      'jawbreakerBurger',
      'spiderPizzaSlice',
      'skinnedTomatoBurger',
    ],
  },
  deadOfMorning: {
    name: 'Dead of Morning',
    theme: 'Breakfast and bakery',
    level: 2,
    price: 150,
    recipes: [
      'brainJellyToast',
      'earOnToast',
      'bloodyPancakeStack',
      'bleedingWaffle',
      'monsterEggOmelet',
      'moldyGrilledCheese',
      'cryptCrackerStack',
      'bonePretzel',
      'noseBun',
      'clawCroissant',
    ],
  },
  sweetRotSweets: {
    name: 'Sweet Rot Sweets',
    theme: 'Desserts and candy',
    level: 4,
    price: 500,
    recipes: [
      'skullLollipop',
      'fangApple',
      'cursedCaramelApple',
      'pusPuddingCup',
      'boneIceCreamCone',
      'brainShake',
      'slimeSundae',
      'eyeballDonut',
      'witchFingerCookie',
      'skullCupcake',
      'coffinCakeSlice',
    ],
  },
  butchersCrypt: {
    name: "The Butcher's Crypt",
    theme: 'Meat, skewers and deli',
    level: 6,
    price: 1200,
    recipes: [
      'tongueTaco',
      'mummyWrap',
      'batWingSandwich',
      'mouthSandwich',
      'rottenFishSandwich',
      'eyeballSkewer',
      'toothKebab',
      'spineSkewer',
      'intestineSausageLink',
      'liverLoaf',
      'ribcageRibs',
    ],
  },
  witchsCauldron: {
    name: "The Witch's Cauldron",
    theme: 'Soups, stews and pies',
    level: 8,
    price: 3000,
    recipes: [
      'slimePickleJar',
      'rottenCheeseWheel',
      'eyeballSoup',
      'creepyChiliBowl',
      'handPie',
      'heartPie',
      'toothyPie',
      'bubblingCauldronStew',
      'monsterMeatPie',
    ],
  },
  gutNoodleHouse: {
    name: 'The Gut Noodle House',
    theme: 'Noodles, dumplings and sushi',
    level: 10,
    price: 7000,
    recipes: [
      'brainSushi',
      'boneMarrowRoll',
      'brainDumpling',
      'earDumplings',
      'eyelidDumpling',
      'tentacleTempura',
      'leechNoodles',
      'maggotMacAndCheese',
      'fleshRavioli',
      'eyeballPasta',
      'gutsSpaghettiBowl',
    ],
  },
} as const satisfies Record<string, Book>;

export interface Book {
  name: string;
  /** A line about what is in it. */
  theme: string;
  /** Restaurant level from which it can be bought. */
  level: number;
  price: number;
  /** Its recipes, in page order. */
  recipes: readonly RecipeId[];
}

export type BookId = keyof typeof BOOKS;
export const BOOK_IDS = Object.keys(BOOKS) as BookId[];
export const STARTING_BOOKS: readonly BookId[] = ['graveyardGrill'];

/** The recipes the owned books teach up to `level`, in book order. */
export const recipesTaught = (books: readonly BookId[], level: number): RecipeId[] =>
  books.flatMap((id) => BOOKS[id].recipes.filter((r) => RECIPES[r].level <= level));

/** Adds recipes to the known list, skipping those already known. */
export function learn(state: GameState, recipes: readonly RecipeId[]): void {
  for (const id of recipes) if (!state.knownRecipes.includes(id)) state.knownRecipes.push(id);
}
