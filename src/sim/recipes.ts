import type { DishId } from './dishes';
import type { StationKind } from './items';

/**
 * A recipe's numbers, with the cook time in minutes. Every book climbs the same ladder of cook
 * times (1 min to 12 h), servings and XP; later books sell for more per serving and give more XP.
 */
const recipe = (
  name: string,
  level: number,
  equipment: StationKind,
  cost: number,
  cookMinutes: number,
  servings: number,
  price: number,
  xp: number,
): Recipe => ({ name, level, equipment, cost, cookMs: cookMinutes * 60_000, servings, price, xp });

/**
 * Every recipe in the game, grouped by cookbook (see books.ts), in the order each book lists them.
 * Ids are the dish library's ids (art/final/dish-library). First-pass tuning values (docs/design.md).
 */
export const RECIPES = {
  // The Graveyard Grill
  brainBurger: recipe('Brain Burger', 1, 'stove', 10, 1, 8, 2, 1),
  fingerFries: recipe('Finger Fries', 2, 'stove', 40, 10, 20, 3, 4),
  wormHotdog: recipe('Worm Hotdog', 2, 'stove', 55, 20, 30, 3, 7),
  toenailChips: recipe('Toenail Chips', 3, 'stove', 75, 30, 40, 3, 9),
  batWingNuggets: recipe('Bat Wing Nuggets', 3, 'stove', 150, 60, 60, 4, 15),
  fangedBurger: recipe('Fanged Burger', 4, 'stove', 250, 120, 100, 4, 28),
  ghostPepperPoppers: recipe('Ghost Pepper Poppers', 4, 'stove', 310, 180, 125, 4, 40),
  zombieMeatballSub: recipe('Zombie Meatball Sub', 5, 'stove', 470, 240, 150, 5, 50),
  jawbreakerBurger: recipe('Jawbreaker Burger', 5, 'stove', 625, 360, 200, 5, 70),
  spiderPizzaSlice: recipe('Spider Pizza Slice', 6, 'oven', 780, 480, 250, 5, 90),
  skinnedTomatoBurger: recipe('Skinned Tomato Burger', 6, 'stove', 1200, 720, 320, 6, 120),
  // Dead of Morning
  brainJellyToast: recipe('Brain Jelly Toast', 2, 'stove', 15, 1, 8, 3, 1),
  earOnToast: recipe('Ear on Toast', 3, 'stove', 50, 10, 20, 4, 5),
  bloodyPancakeStack: recipe('Bloody Pancake Stack', 3, 'stove', 75, 20, 30, 4, 9),
  bleedingWaffle: recipe('Bleeding Waffle', 4, 'stove', 100, 30, 40, 4, 11),
  monsterEggOmelet: recipe('Monster Egg Omelet', 4, 'stove', 190, 60, 60, 5, 19),
  moldyGrilledCheese: recipe('Moldy Grilled Cheese', 5, 'stove', 310, 120, 100, 5, 35),
  cryptCrackerStack: recipe('Crypt Cracker Stack', 6, 'oven', 390, 180, 125, 5, 50),
  bonePretzel: recipe('Bone Pretzel', 6, 'oven', 560, 240, 150, 6, 62),
  noseBun: recipe('Nose Bun', 6, 'oven', 750, 360, 200, 6, 88),
  clawCroissant: recipe('Claw Croissant', 7, 'oven', 940, 480, 250, 6, 112),
  // Sweet Rot Sweets
  skullLollipop: recipe('Skull Lollipop', 4, 'stove', 20, 1, 8, 4, 2),
  fangApple: recipe('Fang Apple', 5, 'stove', 60, 10, 20, 5, 6),
  cursedCaramelApple: recipe('Cursed Caramel Apple', 5, 'stove', 95, 20, 30, 5, 10),
  pusPuddingCup: recipe('Pus Pudding Cup', 6, 'stove', 125, 30, 40, 5, 14),
  boneIceCreamCone: recipe('Bone Ice Cream Cone', 6, 'stove', 225, 60, 60, 6, 22),
  brainShake: recipe('Brain Shake', 7, 'stove', 375, 120, 100, 6, 42),
  slimeSundae: recipe('Slime Sundae', 7, 'stove', 470, 180, 125, 6, 60),
  eyeballDonut: recipe('Eyeball Donut', 8, 'stove', 655, 240, 150, 7, 75),
  witchFingerCookie: recipe('Witch Finger Cookie', 8, 'oven', 875, 360, 200, 7, 105),
  skullCupcake: recipe('Skull Cupcake', 9, 'oven', 1095, 480, 250, 7, 135),
  coffinCakeSlice: recipe('Coffin Cake Slice', 9, 'oven', 1600, 720, 320, 8, 180),
  // The Butcher's Crypt
  tongueTaco: recipe('Tongue Taco', 6, 'stove', 25, 1, 8, 5, 2),
  mummyWrap: recipe('Mummy Wrap', 7, 'stove', 75, 10, 20, 6, 7),
  batWingSandwich: recipe('Bat Wing Sandwich', 7, 'stove', 110, 20, 30, 6, 12),
  mouthSandwich: recipe('Mouth Sandwich', 8, 'stove', 150, 30, 40, 6, 16),
  rottenFishSandwich: recipe('Rotten Fish Sandwich', 8, 'stove', 260, 60, 60, 7, 26),
  eyeballSkewer: recipe('Eyeball Skewer', 9, 'stove', 440, 120, 100, 7, 49),
  toothKebab: recipe('Tooth Kebab', 9, 'stove', 545, 180, 125, 7, 70),
  spineSkewer: recipe('Spine Skewer', 10, 'stove', 750, 240, 150, 8, 88),
  intestineSausageLink: recipe('Intestine Sausage Link', 10, 'stove', 1000, 360, 200, 8, 122),
  liverLoaf: recipe('Liver Loaf', 11, 'oven', 1250, 480, 250, 8, 158),
  ribcageRibs: recipe('Ribcage Ribs', 11, 'oven', 1800, 720, 320, 9, 210),
  // The Witch's Cauldron
  slimePickleJar: recipe('Slime Pickle Jar', 8, 'stove', 30, 1, 8, 6, 2),
  rottenCheeseWheel: recipe('Rotten Cheese Wheel', 9, 'stove', 90, 10, 20, 7, 8),
  eyeballSoup: recipe('Eyeball Soup', 9, 'stove', 130, 20, 30, 7, 14),
  creepyChiliBowl: recipe('Creepy Chili Bowl', 10, 'stove', 175, 30, 40, 7, 18),
  handPie: recipe('Hand Pie', 10, 'oven', 300, 60, 60, 8, 30),
  heartPie: recipe('Heart Pie', 11, 'oven', 500, 120, 100, 8, 56),
  toothyPie: recipe('Toothy Pie', 11, 'oven', 625, 180, 125, 8, 80),
  bubblingCauldronStew: recipe('Bubbling Cauldron Stew', 12, 'stove', 845, 240, 150, 9, 100),
  monsterMeatPie: recipe('Monster Meat Pie', 12, 'oven', 1125, 360, 200, 9, 140),
  // The Gut Noodle House
  brainSushi: recipe('Brain Sushi', 10, 'stove', 35, 1, 8, 7, 2),
  boneMarrowRoll: recipe('Bone Marrow Roll', 11, 'stove', 100, 10, 20, 8, 9),
  brainDumpling: recipe('Brain Dumpling', 11, 'stove', 150, 20, 30, 8, 16),
  earDumplings: recipe('Ear Dumplings', 12, 'stove', 200, 30, 40, 8, 20),
  eyelidDumpling: recipe('Eyelid Dumpling', 12, 'stove', 340, 60, 60, 9, 34),
  tentacleTempura: recipe('Tentacle Tempura', 13, 'stove', 560, 120, 100, 9, 63),
  leechNoodles: recipe('Leech Noodles', 13, 'stove', 705, 180, 125, 9, 90),
  maggotMacAndCheese: recipe('Maggot Mac and Cheese', 14, 'stove', 940, 240, 150, 10, 112),
  fleshRavioli: recipe('Flesh Ravioli', 14, 'stove', 1250, 360, 200, 10, 158),
  eyeballPasta: recipe('Eyeball Pasta', 15, 'stove', 1560, 480, 250, 10, 202),
  gutsSpaghettiBowl: recipe('Guts Spaghetti Bowl', 15, 'stove', 2200, 720, 320, 11, 270),
} as const satisfies Record<string, Recipe>;

export interface Recipe {
  name: string;
  /** Restaurant level at which it is learned, once its book is owned. */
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

/** A cooked dish: a pot on its way to a counter, or the servings sitting on one. */
export interface Dish {
  recipeId: DishId;
  servings: number;
}
