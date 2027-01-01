import { describe, expect, it } from 'vitest';
import { catchUp } from './away';
import { BOOK_IDS, BOOKS } from './books';
import { CHALLENGES, goalOf, RUSH_MS } from './challenges';
import { cookbookPages } from './cookbook';
import { serveCustomer } from './customers';
import { FAVORITES } from './favorites';
import { fillMeter } from './frenzy';
import { SPECIAL_LOOKS } from './looks';
import { RECIPE_IDS, type RecipeId } from './recipes';
import { deserialize, serialize } from './save';
import { buyBook } from './shop';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { noArrivals, seatZombie, stockBrainBites, ticksFor } from './testUtils';

/** A diner where nothing happens by itself, with all of these recipes' challenges open. */
function diner(...open: RecipeId[]): GameState {
  const state = noArrivals(createInitialState());
  state.workers = [];
  for (const id of open) state.challenges[id] = 0;
  return state;
}

describe('the challenges', () => {
  it('there is one for every recipe but the first of each book', () => {
    const first = BOOK_IDS.map((id) => BOOKS[id].recipes[0]);
    expect(Object.keys(CHALLENGES).sort()).toEqual(
      RECIPE_IDS.filter((id) => !(first as RecipeId[]).includes(id)).sort(),
    );
  });

  it('can all be done with the books up to theirs', () => {
    const known = new Set<RecipeId>();
    for (const book of BOOK_IDS) {
      const [first, ...others] = BOOKS[book].recipes as readonly RecipeId[];
      known.add(first!);
      let before = -1;
      while (known.size !== before) {
        before = known.size;
        for (const id of others) {
          const goal = goalOf(id)!;
          const isInReach =
            goal.kind === 'serve'
              ? known.has(goal.dish)
              : goal.kind !== 'feed' || known.has(FAVORITES[goal.look] as RecipeId);
          if (isInReach) known.add(id);
        }
      }
      for (const id of others) expect(known, id).toContain(id);
    }
  });

  it('feeding is always about a special, which the menu can attract', () => {
    for (const goal of Object.values(CHALLENGES))
      if (goal.kind === 'feed') expect(SPECIAL_LOOKS).toContain(goal.look);
  });
});

describe('a challenge', () => {
  it('counts servings of its dish, and teaches the recipe when it is done', () => {
    const state = diner();
    state.challenges.fingerFries = 24;
    serveCustomer(state, { ...seatZombie(state), order: 'wormHotdog' });
    expect(tick(state)).not.toContainEqual({ kind: 'learned', recipeId: 'fingerFries' });
    serveCustomer(state, seatZombie(state));
    expect(tick(state)).toContainEqual({ kind: 'learned', recipeId: 'fingerFries' });
    expect(state.knownRecipes).toEqual(['brainBurger', 'fingerFries']);
    expect(state.challenges).not.toHaveProperty('fingerFries');
  });

  it('counts every serving of a Glutton', () => {
    const state = diner();
    serveCustomer(state, { ...seatZombie(state), kind: 'glutton', servings: 12 });
    expect(state.challenges.fingerFries).toBe(12);
  });

  it('counts how often a zombie was fed, whatever it ate', () => {
    const state = diner();
    serveCustomer(state, { ...seatZombie(state), look: 'zombie-farmer' });
    serveCustomer(state, { ...seatZombie(state), look: 'zombie-cop' });
    expect(state.challenges.batWingNuggets).toBe(1);
  });

  it('keeps the best rush: the most zombies served in five minutes', () => {
    const state = diner();
    for (let i = 0; i < 6; i++) serveCustomer(state, seatZombie(state));
    expect(state.challenges.ghostPepperPoppers).toBe(6);
    state.simTimeMs += RUSH_MS;
    serveCustomer(state, seatZombie(state));
    expect(state.servedAtMs).toHaveLength(1);
    expect(state.challenges.ghostPepperPoppers).toBe(6);
  });

  it('counts frenzies, and how long the longest went on', () => {
    const state = diner('clawCroissant');
    tick(state);
    fillMeter(state);
    runTicks(state, ticksFor(20_000));
    expect(state.challenges.spiderPizzaSlice).toBe(1);
    expect(state.challenges.clawCroissant).toBe(19);
  });

  it('counts what is sold while the player is away', () => {
    const state = createInitialState();
    stockBrainBites(state, 25);
    catchUp(state, 3_600_000);
    expect(tick(state)).toContainEqual({ kind: 'learned', recipeId: 'fingerFries' });
  });

  it('begins when its book is bought, and is saved', () => {
    const state = diner();
    Object.assign(state, { coins: 1000, level: 2 });
    serveCustomer(state, { ...seatZombie(state), order: 'brainJellyToast' });
    buyBook(state, 'deadOfMorning');
    expect(state.challenges.earOnToast).toBe(0);
    serveCustomer(state, { ...seatZombie(state), order: 'brainJellyToast' });
    expect(deserialize(serialize(state, 0))?.state.challenges.earOnToast).toBe(1);
  });
});

it('the cookbook names a dish or a zombie only once the player has found it', () => {
  const state = createInitialState();
  const isNamed = (id: RecipeId) =>
    cookbookPages(state, 'graveyardGrill').find((page) => page.id === id)?.challenge?.isNamed;
  expect(isNamed('fingerFries')).toBe(true); // Brain Burger
  expect(isNamed('wormHotdog')).toBe(false); // Finger Fries
  expect(isNamed('batWingNuggets')).toBe(false); // Farmer Mulch
  state.guests['zombie-farmer'] = { visits: 1, fed: 0, isNew: true };
  expect(isNamed('batWingNuggets')).toBe(true);
  expect(isNamed('spiderPizzaSlice')).toBe(true);
});
