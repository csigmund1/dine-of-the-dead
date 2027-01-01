import { describe, expect, it } from 'vitest';
import { BOOK_IDS, BOOKS } from './books';
import { cookbookPages, cookbookShelf, isOwned } from './cookbook';
import { stoves } from './kitchen';
import { gainXp, grantCoins } from './ledger';
import { xpForLevel } from './levels';
import { RECIPE_IDS, RECIPES } from './recipes';
import { buyBook, buyBookCheck } from './shop';
import { createInitialState, tick, type GameState } from './state';
import { stoveOf } from './testUtils';

/** A new game levelled up the way play does it: XP, then a tick grants the levels. */
function reachedLevel(level: number): GameState {
  const state = createInitialState();
  gainXp(state, xpForLevel(level));
  tick(state);
  return state;
}

describe('the books', () => {
  it('hold every recipe exactly once, each learned no earlier than its book is on sale', () => {
    const all = BOOK_IDS.flatMap((b) => BOOKS[b].recipes);
    expect([...all].sort()).toEqual([...RECIPE_IDS].sort());
    for (const b of BOOK_IDS) {
      const [first, ...rest] = BOOKS[b].recipes;
      expect(RECIPES[first!].level).toBe(BOOKS[b].level);
      for (const r of rest) expect(RECIPES[r].level).toBeGreaterThanOrEqual(BOOKS[b].level);
    }
  });

  it('a new game owns the Graveyard Grill and knows only the Brain Burger', () => {
    const state = createInitialState();
    expect(state.ownedBooks).toEqual(['graveyardGrill']);
    expect(state.knownRecipes).toEqual(['brainBurger']);
  });
});

describe('buying a book', () => {
  it('needs its level, then its price', () => {
    const state = createInitialState();
    grantCoins(state, 10_000);
    expect(buyBookCheck(state, 'deadOfMorning').result).toBe('needsLevel');
    expect(buyBookCheck(state, 'graveyardGrill').result).toBe('owned');
    const poor = reachedLevel(2);
    poor.coins = BOOKS.deadOfMorning.price - 1;
    expect(buyBook(poor, 'deadOfMorning')).toBe('notEnoughCoins');
    expect(poor.ownedBooks).toEqual(['graveyardGrill']);
  });

  it('pays, teaches its first recipe and opens the challenges for the others', () => {
    const state = reachedLevel(4);
    state.coins = BOOKS.deadOfMorning.price + 5;
    expect(buyBook(state, 'deadOfMorning')).toBe('ok');
    expect(state.coins).toBe(5);
    expect(state.ownedBooks).toContain('deadOfMorning');
    const [first, ...others] = BOOKS.deadOfMorning.recipes;
    expect(state.knownRecipes).toContain(first);
    for (const id of others) expect(state.challenges[id]).toBe(0);
  });

  it('levels teach nothing', () => {
    expect(reachedLevel(6).knownRecipes).toEqual(['brainBurger']);
  });
});

describe('the cookbook shelf', () => {
  it('lists the books owned and on sale, with how many of their recipes are known', () => {
    expect(cookbookShelf(reachedLevel(2))).toEqual([
      { id: 'graveyardGrill', result: 'owned', learned: 1 },
      { id: 'deadOfMorning', result: 'notEnoughCoins', learned: 0 },
    ]);
  });

  it('keeps a book from the player until its level is reached', () => {
    const ids = (level: number) => cookbookShelf(reachedLevel(level)).map((b) => b.id);
    expect(ids(1)).toEqual(['graveyardGrill']);
    expect(ids(3)).toEqual(['graveyardGrill', 'deadOfMorning']);
    expect(ids(10)).toEqual(BOOK_IDS);
  });

  it('is in book order, whatever order they were bought in', () => {
    const state = createInitialState();
    state.ownedBooks.push('butchersCrypt', 'deadOfMorning');
    const shelf = cookbookShelf(state);
    expect(shelf.map((b) => b.id)).toEqual(['graveyardGrill', 'deadOfMorning', 'butchersCrypt']);
    expect(shelf.every(isOwned)).toBe(true);
  });

  it('has the Necronomicuisine once one of its dishes is found', () => {
    const state = createInitialState();
    state.discoveredDishes.push('brainWellington');
    const secret = cookbookShelf(state).at(-1)!;
    expect(secret).toEqual({ id: 'necronomicuisine', result: 'secret', learned: 1 });
    expect(isOwned(secret)).toBe(true);
  });
});

describe('a book’s pages', () => {
  it('list its recipes in order, known or not, with a free stove to cook on', () => {
    const state = createInitialState();
    const pages = cookbookPages(state, 'graveyardGrill');
    expect(pages.map((e) => e.id)).toEqual(BOOKS.graveyardGrill.recipes);
    const stove = stoveOf(state);
    expect(pages[0]).toEqual({
      id: 'brainBurger',
      known: true,
      challenge: null,
      mastery: { hats: 0, served: 0, next: 240 },
      price: 2,
      cost: 10,
      cookMs: 60_000,
      servings: 8,
      cook: 'ok',
      stoveId: stove.id,
    });
    expect(pages[1]).toMatchObject({ known: false, cook: 'unknownRecipe' });
  });

  it('say when every stove is busy, or there is none', () => {
    const state = createInitialState();
    for (const s of stoves(state))
      s.job = { recipeId: 'brainBurger', remainingMs: 1, totalMs: 1, servings: 8 };
    expect(cookbookPages(state, 'graveyardGrill')[0]).toMatchObject({
      cook: 'noFreeStove',
      stoveId: null,
    });
  });

  it('a cook time override (dev mode) applies to every recipe', () => {
    const pages = cookbookPages(createInitialState(), 'graveyardGrill', 5000);
    expect(pages.every((e) => e.cookMs === 5000)).toBe(true);
  });
});

describe('a book opened from a tapped stove', () => {
  it('cooks every recipe there, saying when it is busy', () => {
    const state = createInitialState();
    grantCoins(state, 10_000);
    const stove = stoveOf(state);
    const pages = cookbookPages(state, 'graveyardGrill', null, stove.id);
    expect(pages[0]).toMatchObject({ cook: 'ok', stoveId: stove.id });
    stove.job = { recipeId: 'brainBurger', remainingMs: 1, totalMs: 1, servings: 8 };
    expect(cookbookPages(state, 'graveyardGrill', null, stove.id)[0]?.cook).toBe('busy');
  });
});
