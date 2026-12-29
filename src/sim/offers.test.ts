import { describe, expect, it } from 'vitest';
import type { Customer } from './customers';
import { placeItem } from './items';
import { stockCounter, type CookJob } from './kitchen';
import type { SimEvent } from './ledger';
import { choose, helpUnasked, offersNow, SOUS_CHEF_CUT_MS, type Choice } from './offers';
import type { RecipeId } from './recipes';
import { createInitialState, runTicks, type GameState } from './state';
import { counterOf, noArrivals, runUntil, seatZombie, stoveOf } from './testUtils';
import type { VipKind } from './vips';

const H = 3_600_000;
const job = (recipeId: RecipeId, hours: number): CookJob => ({
  recipeId,
  servings: 30,
  remainingMs: hours * H,
  totalMs: 10 * H,
});

function diner(): GameState {
  const state = noArrivals(createInitialState());
  state.workers = [];
  return state;
}
function seated(state: GameState, kind: VipKind): Customer {
  const vip = seatZombie(state);
  return Object.assign(vip, { kind, offers: true });
}
/** A diner with a Sous-Chef seated and these dishes cooking. */
function withChef(...jobs: CookJob[]) {
  const state = diner();
  const second = placeItem(state, 'stove', { col: 3, row: 2 })!;
  if (jobs[0]) stoveOf(state).job = jobs[0];
  if (jobs[1]) second.job = jobs[1];
  return { state, second, chef: seated(state, 'sous-chef') };
}
const choicesIn = (state: GameState): Choice[] => offersNow(state)[0]?.choices ?? [];

describe('the Sous-Chef', () => {
  it('offers each dish cooking with the time it would save, the longest first', () => {
    const { state } = withChef(job('brainBurger', 1), job('fingerFries', 5));
    expect(choicesIn(state)).toMatchObject([
      { kind: 'cut', dish: 'fingerFries', savesMs: 2 * H },
      { kind: 'cut', dish: 'brainBurger', savesMs: H },
    ]);
  });

  it('cuts the chosen dish, once', () => {
    const { state, second, chef } = withChef(job('brainBurger', 5), job('fingerFries', 4));
    const [, shorter] = choicesIn(state);
    expect(choose(state, chef.id, shorter!)).toBe('ok');
    expect(second.job?.remainingMs).toBe(2 * H);
    expect(stoveOf(state).job?.remainingMs).toBe(5 * H);
    expect(offersNow(state)).toEqual([]);
    expect(choose(state, chef.id, shorter!)).toBe('gone');
  });

  it('a dish it finishes gives its XP and is counted', () => {
    const { state, chef } = withChef(job('fingerFries', 1));
    choose(state, chef.id, choicesIn(state)[0]!);
    expect(stoveOf(state).job?.remainingMs).toBe(0);
    expect(state.xp).toBe(4);
    expect(state.stats.dishesCooked).toEqual({ fingerFries: 1 });
  });

  it('can add a quarter to the pot instead when one dish is cooking', () => {
    const { state, chef } = withChef(job('fingerFries', 5));
    const extra = choicesIn(state)[1]!;
    expect(extra).toMatchObject({ kind: 'extra', servings: 8 });
    choose(state, chef.id, extra);
    expect(stoveOf(state).job).toMatchObject({ servings: 38, remainingMs: 5 * H });
  });

  it('left alone, cuts the dish with the most time left as it goes', () => {
    const { state, second, chef } = withChef(job('brainBurger', 3), job('fingerFries', 5));
    chef.stage = 'eating';
    const events: SimEvent[] = [];
    for (let i = 0; i < 200 && chef.stage === 'eating'; i++) events.push(...runTicks(state, 1));
    expect(second.job?.remainingMs).toBe(3 * H);
    expect(events).toContainEqual({
      kind: 'sousChefCut',
      dish: 'fingerFries',
      savedMs: SOUS_CHEF_CUT_MS,
    });
    helpUnasked(state, events, chef);
    expect(second.job?.remainingMs).toBe(3 * H);
  });

  it('has nothing to offer when nothing is cooking', () => {
    const { state, chef } = withChef();
    expect(offersNow(state)).toEqual([]);
    helpUnasked(state, [], chef);
  });
});

describe('the Glutton', () => {
  function withGlutton() {
    const state = diner();
    stockCounter(counterOf(state), { recipeId: 'brainBurger', servings: 12 });
    const second = placeItem(state, 'counter', { col: 3, row: 2 })!;
    stockCounter(second, { recipeId: 'fingerFries', servings: 9 });
    return { state, second, glutton: Object.assign(seated(state, 'glutton'), { servings: 10 }) };
  }

  it('can be told to eat another dish; how much is up to him and what is there', () => {
    const { state, glutton } = withGlutton();
    expect(choicesIn(state).map(({ dish }) => dish)).toEqual(['brainBurger', 'fingerFries']);
    expect(choose(state, glutton.id, { kind: 'eat', dish: 'fingerFries' })).toBe('ok');
    expect(glutton.order).toBe('fingerFries');
    expect(glutton.servings).toBeGreaterThanOrEqual(5);
    expect(glutton.servings).toBeLessThanOrEqual(9);
    expect(offersNow(state)).toEqual([]);
  });

  it('keeps his order when told to have what he was having', () => {
    const { state, glutton } = withGlutton();
    choose(state, glutton.id, { kind: 'eat', dish: 'brainBurger' });
    expect(glutton).toMatchObject({ order: 'brainBurger', servings: 10 });
  });

  it('has no choice with one dish out, or once his food is on the way', () => {
    const { state, second } = withGlutton();
    const dish = second.dish!;
    delete second.dish;
    expect(offersNow(state)).toEqual([]);
    second.dish = dish;
    state.workers = createInitialState().workers;
    runUntil(state, () => state.workers[0]!.carrying !== null);
    expect(offersNow(state)).toEqual([]);
  });
});
