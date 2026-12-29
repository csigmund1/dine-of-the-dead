import { describe, expect, it } from 'vitest';
import { BOOK_IDS, BOOKS } from './books';
import { billOf } from './customers';
import { FAVORITE_DRAW, FAVORITE_PAY, FAVORITES, hasFavorite } from './favorites';
import { lookForRoll, SPECIAL_LOOKS, specialShare } from './looks';
import type { RecipeId } from './recipes';
import { createInitialState, runTicks, type GameState } from './state';
import { counterOf, noArrivals } from './testUtils';

/** Who comes in and what each orders while this dish is out, over many zombies. */
function visitors(dish: RecipeId) {
  const state: GameState = createInitialState(3);
  state.workers = [];
  const seen = new Map<number, { look: string; order: string }>();
  for (let i = 0; i < 8_000; i++) {
    counterOf(state).dish = { recipeId: dish, servings: 50 };
    runTicks(state, 1, { forcedKind: 'normal' });
    for (const { id, look, order } of state.customers) seen.set(id, { look, order });
    // They need not wait and leave: the seats are for the next ones.
    if (state.customers.length > 1) state.customers = [];
    state.nextArrivalMs = 0;
  }
  return [...seen.values()];
}

describe('favorites', () => {
  it('every cookbook has one or more, and the first two have five', () => {
    const inBook = (book: (typeof BOOK_IDS)[number]) =>
      SPECIAL_LOOKS.filter((look) =>
        (BOOKS[book].recipes as readonly string[]).includes(FAVORITES[look]),
      ).length;
    for (const book of BOOK_IDS) expect(inBook(book)).toBeGreaterThan(0);
    expect(inBook('graveyardGrill') + inBook('deadOfMorning')).toBe(5);
  });

  it('four of them out bring specials to a quarter of the ordinary zombies late in the game', () => {
    const out = SPECIAL_LOOKS.slice(0, 4);
    const rolls = 20_000;
    let specials = 0;
    for (let i = 0; i < rolls; i++) {
      const look = lookForRoll(i / rolls, 15, (l) => (out.includes(l) ? FAVORITE_DRAW : 1));
      if ((SPECIAL_LOOKS as readonly string[]).includes(look)) specials++;
    }
    expect(specials / rolls).toBeCloseTo(0.25, 2);
  });

  it('a special comes three times as often for its favorite, and orders it', () => {
    const farmers = (dish: RecipeId) => {
      const all = visitors(dish);
      return all.filter(({ look }) => look === 'zombie-farmer').length / all.length;
    };
    const each = specialShare(1) / SPECIAL_LOOKS.length;
    expect(farmers('wormHotdog')).toBeCloseTo(each * FAVORITE_DRAW, 2);
    expect(farmers('fingerFries')).toBeCloseTo(each, 2);
  });

  it('a special pays double for it, tip and all; a common zombie does not', () => {
    const state = noArrivals(createInitialState());
    const bill = (look: 'zombie' | 'zombie-farmer', order: RecipeId) => {
      const { price, tip } = billOf(state, {
        kind: 'normal',
        look,
        order,
        servings: 1,
        waitedMs: 0,
      });
      return price + tip;
    };
    const plain = bill('zombie', 'wormHotdog');
    expect(bill('zombie-farmer', 'wormHotdog')).toBe(plain * FAVORITE_PAY);
    expect(bill('zombie-farmer', 'fingerFries')).toBe(bill('zombie', 'fingerFries'));
    expect(hasFavorite({ look: 'zombie', order: 'brainBurger' })).toBe(false);
  });
});
