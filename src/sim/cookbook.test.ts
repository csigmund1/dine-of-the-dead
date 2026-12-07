import { describe, expect, it } from 'vitest';
import { cookbook } from './cookbook';
import { gainXp } from './ledger';
import { xpForLevel } from './levels';
import { RECIPE_IDS, RECIPES } from './recipes';
import { createInitialState, tick, type GameState } from './state';

/** A new game levelled up the way play does it: XP, then a tick grants the levels. */
function reachedLevel(level: number): GameState {
  const state = createInitialState();
  gainXp(state, xpForLevel(level));
  tick(state);
  return state;
}

describe('the cookbook', () => {
  it('lists every recipe, in recipe-table order, with its cook time', () => {
    const entries = cookbook(createInitialState());
    expect(entries.map((e) => e.id)).toEqual(RECIPE_IDS);
    expect(entries[0]).toEqual({ id: 'brainBites', known: true, cookMs: 60_000 });
  });

  it.each([1, 2, 3, 4, 5, 6])(
    'at level %i, exactly the recipes up to that level are known',
    (level) => {
      const known = cookbook(reachedLevel(level))
        .filter((e) => e.known)
        .map((e) => e.id);
      expect(known).toEqual(RECIPE_IDS.filter((id) => RECIPES[id].level <= level));
    },
  );

  it('follows what the game knows, not just the level', () => {
    const state = createInitialState();
    state.knownRecipes.push('gutbucketStew'); // e.g. taught some other way later
    const stew = cookbook(state).find((e) => e.id === 'gutbucketStew');
    expect(stew?.known).toBe(true);
  });

  it('a cook time override (dev mode) applies to every recipe', () => {
    expect(cookbook(createInitialState(), 5000).map((e) => e.cookMs)).toEqual(
      RECIPE_IDS.map(() => 5000),
    );
  });
});
