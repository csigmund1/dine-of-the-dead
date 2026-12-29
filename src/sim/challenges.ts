import { BOOKS, learn, type BookId } from './books';
import type { Customer } from './customers';
import type { DishId } from './dishes';
import type { SimEvent } from './ledger';
import type { Look } from './looks';
import { RECIPE_IDS, type RecipeId } from './recipes';
import type { GameState } from './state';

/**
 * Recipe challenges (see "Recipe challenges" in docs/design.md). A cookbook teaches its first recipe
 * when it is bought; each of the others has one challenge, and finishing it teaches the recipe,
 * whatever the level. All of a book's challenges count from the day it is bought.
 */

/** The time a 'rush' has to be done in. */
export const RUSH_MS = 5 * 60_000;

export type Goal =
  /** Serve this many servings of a dish. */
  | { kind: 'serve'; dish: RecipeId; count: number }
  /** Give one zombie its food this many times. */
  | { kind: 'feed'; look: Look; count: number }
  /** Serve this many zombies within RUSH_MS. */
  | { kind: 'rush'; count: number }
  /** Set off this many frenzies. */
  | { kind: 'frenzies'; count: number }
  /** Keep one frenzy going for this many seconds. */
  | { kind: 'frenzyLasts'; count: number };

const serve = (count: number, dish: RecipeId): Goal => ({ kind: 'serve', dish, count });
const feed = (look: Look, count: number): Goal => ({ kind: 'feed', look, count });
const rush = (count: number): Goal => ({ kind: 'rush', count });
const frenzies = (count: number): Goal => ({ kind: 'frenzies', count });
const frenzyLasts = (count: number): Goal => ({ kind: 'frenzyLasts', count });

type FirstRecipe = { [B in BookId]: (typeof BOOKS)[B]['recipes'][0] }[BookId];
/** The recipes a book does not teach by itself. */
export type ChallengeId = Exclude<RecipeId, FirstRecipe>;

/** What teaches each recipe. First guesses; the zombies' favorites are in favorites.ts. */
export const CHALLENGES: Record<ChallengeId, Goal> = {
  // The Graveyard Grill: the first ones are short
  fingerFries: serve(25, 'brainBurger'),
  wormHotdog: serve(40, 'fingerFries'),
  toenailChips: serve(50, 'wormHotdog'),
  batWingNuggets: feed('zombie-farmer', 10),
  fangedBurger: serve(200, 'toenailChips'),
  ghostPepperPoppers: rush(20),
  zombieMeatballSub: serve(200, 'batWingNuggets'),
  jawbreakerBurger: feed('zombie-cowboy', 10),
  spiderPizzaSlice: frenzies(5),
  skinnedTomatoBurger: feed('zombie-dentist', 10),
  // Dead of Morning
  earOnToast: serve(60, 'brainJellyToast'),
  bloodyPancakeStack: serve(100, 'earOnToast'),
  bleedingWaffle: feed('zombie-dj', 10),
  monsterEggOmelet: serve(150, 'bloodyPancakeStack'),
  moldyGrilledCheese: rush(25),
  cryptCrackerStack: serve(200, 'bleedingWaffle'),
  bonePretzel: serve(200, 'monsterEggOmelet'),
  noseBun: feed('zombie-acrobat', 12),
  clawCroissant: frenzyLasts(75),
  // Sweet Rot Sweets
  fangApple: serve(80, 'skullLollipop'),
  cursedCaramelApple: serve(150, 'fangApple'),
  pusPuddingCup: serve(200, 'cursedCaramelApple'),
  boneIceCreamCone: feed('zombie-farmer', 15),
  brainShake: serve(200, 'pusPuddingCup'),
  slimeSundae: rush(30),
  eyeballDonut: feed('zombie-astronaut', 15),
  witchFingerCookie: feed('zombie-cop', 15),
  skullCupcake: serve(250, 'boneIceCreamCone'),
  coffinCakeSlice: frenzies(12),
  // The Butcher's Crypt
  mummyWrap: serve(100, 'tongueTaco'),
  batWingSandwich: serve(200, 'mummyWrap'),
  mouthSandwich: feed('zombie-cowboy', 25),
  rottenFishSandwich: serve(200, 'batWingSandwich'),
  eyeballSkewer: feed('zombie-pirate', 25),
  toothKebab: rush(45),
  spineSkewer: serve(250, 'mouthSandwich'),
  intestineSausageLink: feed('zombie-dentist', 25),
  liverLoaf: frenzyLasts(90),
  ribcageRibs: serve(300, 'eyeballSkewer'),
  // The Witch's Cauldron
  rottenCheeseWheel: serve(120, 'slimePickleJar'),
  eyeballSoup: feed('zombie-hazmat', 35),
  creepyChiliBowl: serve(250, 'rottenCheeseWheel'),
  handPie: rush(60),
  heartPie: feed('zombie-clown', 35),
  toothyPie: serve(250, 'creepyChiliBowl'),
  bubblingCauldronStew: frenzies(20),
  monsterMeatPie: feed('zombie-basketball', 35),
  // The Gut Noodle House
  boneMarrowRoll: serve(150, 'brainSushi'),
  brainDumpling: serve(250, 'boneMarrowRoll'),
  earDumplings: feed('zombie-acrobat', 50),
  eyelidDumpling: serve(300, 'brainDumpling'),
  tentacleTempura: rush(80),
  leechNoodles: feed('zombie-buccaneer', 50),
  maggotMacAndCheese: serve(300, 'eyelidDumpling'),
  fleshRavioli: feed('zombie-astronaut', 50),
  eyeballPasta: frenzyLasts(100),
  gutsSpaghettiBowl: serve(400, 'leechNoodles'),
};

/** How far each open challenge is, by the recipe it teaches. */
export type Challenges = Partial<Record<RecipeId, number>>;

export const goalOf = (id: RecipeId): Goal | undefined =>
  (CHALLENGES as Partial<Record<RecipeId, Goal>>)[id];

/** A book is the player's: it teaches its first recipe and opens the others' challenges. */
export function openBook(state: GameState, book: BookId): void {
  const [first, ...others] = BOOKS[book].recipes;
  learn(state, [first]);
  for (const id of others) if (!state.knownRecipes.includes(id)) state.challenges[id] = 0;
}

/** Works out each open challenge again; `next` gives its new count, from its goal and count now. */
function count(state: GameState, next: (goal: Goal, now: number) => number): void {
  for (const id of RECIPE_IDS) {
    const now = state.challenges[id];
    const goal = goalOf(id);
    if (now !== undefined && goal) state.challenges[id] = Math.min(goal.count, next(goal, now));
  }
}

/** Servings of a dish went out, with the player there or not. */
export const countServings = (state: GameState, dish: DishId, servings: number): void =>
  count(state, (goal, now) => (goal.kind === 'serve' && goal.dish === dish ? now + servings : now));

/** A zombie was handed its food: its servings, its visit and the rush it is part of count. */
export function countGuest(state: GameState, { look, order, servings }: Customer): void {
  const since = state.simTimeMs - RUSH_MS;
  state.servedAtMs = [...state.servedAtMs.filter((ms) => ms > since), state.simTimeMs];
  countServings(state, order, servings);
  count(state, (goal, now) => {
    if (goal.kind === 'feed' && goal.look === look) return now + 1;
    return goal.kind === 'rush' ? Math.max(now, state.servedAtMs.length) : now;
  });
}

export const countFrenzy = (state: GameState): void =>
  count(state, (goal, now) => (goal.kind === 'frenzies' ? now + 1 : now));

/** A frenzy has gone on for this long. */
export const countFrenzyTime = (state: GameState, ms: number): void =>
  count(state, (goal, now) =>
    goal.kind === 'frenzyLasts' ? Math.max(now, Math.floor(ms / 1000)) : now,
  );

/** Teaches the recipes whose challenges are finished, each reported as a 'learned' event. */
export function finishChallenges(state: GameState, events: SimEvent[]): void {
  for (const id of RECIPE_IDS) {
    const now = state.challenges[id];
    if (now === undefined || now < (goalOf(id)?.count ?? 0)) continue;
    learn(state, [id]);
    events.push({ kind: 'learned', recipeId: id });
  }
}
