import { describe, expect, it } from 'vitest';
import { BOOK_IDS, BOOKS } from './books';
import { cookbookShelf, secretPages } from './cookbook';
import { cookCheck, stations } from './kitchen';
import { deserialize, serialize } from './save';
import { RECIPE_IDS, type RecipeId } from './recipes';
import {
  discoverDish,
  SECRET_BOOK_ID,
  SECRET_DISH_IDS,
  SECRET_DISHES,
  secretDishesUnlockedAt,
} from './secretDishes';
import { createInitialState } from './state';

describe('the Necronomicuisine dishes', () => {
  it('are ten, unlocking every second level from 4 to 22, as the design table', () => {
    expect(SECRET_DISH_IDS).toHaveLength(10);
    expect(SECRET_DISH_IDS.map((id) => SECRET_DISHES[id].level)).toEqual([
      4, 6, 8, 10, 12, 14, 16, 18, 20, 22,
    ]);
    expect(SECRET_DISHES.brainWellington).toEqual({
      name: 'Brain Wellington',
      level: 4,
      price: 15,
    });
  });

  it('are never part of any cookbook, so they can never be cooked', () => {
    const recipes = new Set<string>(BOOK_IDS.flatMap((id) => BOOKS[id].recipes));
    for (const id of SECRET_DISH_IDS) {
      expect(recipes.has(id)).toBe(false);
      expect(RECIPE_IDS).not.toContain(id);
    }
  });

  it('are offered by the Wandering Chef only from their unlock level', () => {
    expect(secretDishesUnlockedAt(3)).toEqual([]);
    expect(secretDishesUnlockedAt(4)).toEqual(['brainWellington']);
    expect(secretDishesUnlockedAt(9)).toEqual(['brainWellington', 'coqAuVein', 'foieGrave']);
    expect(secretDishesUnlockedAt(22)).toEqual(SECRET_DISH_IDS);
  });
});

describe('discovering a secret dish', () => {
  it('is recorded once, in the order found', () => {
    const state = createInitialState();
    expect(discoverDish(state, 'foieGrave')).toBe(true);
    expect(discoverDish(state, 'brainWellington')).toBe(true);
    expect(discoverDish(state, 'foieGrave')).toBe(false);
    expect(state.discoveredDishes).toEqual(['foieGrave', 'brainWellington']);
  });

  it('does not make it cookable: no station cooks it, and the known recipes stay the same', () => {
    const state = createInitialState();
    const before = [...state.knownRecipes];
    discoverDish(state, 'brainWellington');
    const stove = stations(state).find((s) => s.kind === 'stove')!;
    // Not a RecipeId: the cookbook never offers it, and cookCheck must refuse it too.
    const secret = 'brainWellington' as RecipeId;
    expect(cookCheck(state, stove.id, secret).result).toBe('unknownRecipe');
    expect(state.knownRecipes).toEqual(before);
  });

  it('survives a save, and a save with an unknown dish is refused', () => {
    const state = createInitialState();
    discoverDish(state, 'coqAuVein');
    const loaded = deserialize(serialize(state, 0));
    expect(loaded?.state.discoveredDishes).toEqual(['coqAuVein']);

    const bad = JSON.parse(serialize(state, 0));
    bad.state.discoveredDishes = ['noSuchDish'];
    expect(deserialize(JSON.stringify(bad))).toBeNull();
  });
});

describe('the Necronomicuisine on the shelf and in its pages', () => {
  it('is the seventh cover, with how many dishes are found, and not a cookbook', () => {
    const state = createInitialState();
    discoverDish(state, 'brainWellington');
    const shelf = cookbookShelf(state);
    expect(shelf).toHaveLength(BOOK_IDS.length + 1);
    expect(shelf[BOOK_IDS.length]).toEqual({
      id: SECRET_BOOK_ID,
      result: 'secret',
      learned: 1,
    });
  });

  it('lists all ten dishes in order, with only the discovered ones marked', () => {
    const state = createInitialState();
    discoverDish(state, 'bouillabones');
    const pages = secretPages(state);
    expect(pages.map((p) => p.id)).toEqual(SECRET_DISH_IDS);
    expect(pages.filter((p) => p.discovered).map((p) => p.id)).toEqual(['bouillabones']);
    expect(pages[9]).toMatchObject({
      name: 'Bouillabones',
      price: 24,
      level: 22,
      discovered: true,
    });
  });
});
