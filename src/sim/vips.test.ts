import { describe, expect, it } from 'vitest';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { PATIENCE_MS } from './customers';
import {
  finishedPot,
  atLevel,
  owning,
  pays,
  runUntil,
  seatZombie,
  stockBrainBites,
  stoveOf,
  ticksFor,
} from './testUtils';
import type { SimEvent } from './ledger';
import { canCome, HIGH_ROLLER_TIP, rollKind, vipForRoll, vipSeated, type VipKind } from './vips';

describe('the VIP roll', () => {
  it.each([
    [0, 'glutton'],
    [0.0029, 'glutton'],
    [0.0031, 'high-roller'],
    [0.0059, 'high-roller'],
    [0.0061, 'sous-chef'],
    [0.0079, 'sous-chef'],
    [0.0081, 'wandering-chef'],
    [0.0099, 'wandering-chef'],
    [0.0101, undefined],
    [0.999, undefined],
  ])('a roll of %d lands on %s', (roll, kind) => {
    expect(vipForRoll(roll)).toBe(kind);
  });

  it('sends High Rollers from level 3, about 3 in 1000 zombies', () => {
    const share = (level: number) => {
      const state = atLevel(createInitialState(), level);
      const kinds = Array.from({ length: 10_000 }, () => rollKind(state));
      return kinds.filter((k) => k === 'high-roller').length / kinds.length;
    };
    expect(share(2)).toBe(0);
    expect(share(3)).toBeGreaterThan(0.001);
    expect(share(3)).toBeLessThan(0.006);
  });

  it('rolls every built VIP, and normal zombies otherwise', () => {
    const state = atLevel(createInitialState(), 10);
    stockBrainBites(state, 50);
    const kinds = new Set(Array.from({ length: 10_000 }, () => rollKind(state)));
    expect(kinds).toEqual(new Set(['normal', 'glutton', 'high-roller', 'wandering-chef']));
  });
});

describe('when a VIP can come', () => {
  /** A counter full of food and a dish on the stove, so that every VIP would do something. */
  const ready = (level: number): GameState => {
    const state = atLevel(createInitialState(), level);
    stockBrainBites(state, 8);
    stoveOf(state).job = {
      recipeId: 'brainBurger',
      servings: 8,
      remainingMs: 1000,
      totalMs: 3000,
    };
    return state;
  };

  it.each<[VipKind, number]>([
    ['glutton', 1],
    ['high-roller', 3],
    ['sous-chef', 1],
    ['wandering-chef', 4],
  ])('%s: from level %d', (kind, level) => {
    expect(canCome(ready(level), kind)).toBe(true);
    if (level > 1) expect(canCome(ready(level - 1), kind)).toBe(false);
  });

  it('a Glutton needs a counter with 5 servings that no one has ordered', () => {
    const state = ready(1);
    for (let n = 0; n < 3; n++) seatZombie(state);
    expect(canCome(state, 'glutton')).toBe(true); // 8 there, 3 ordered
    seatZombie(state);
    expect(canCome(state, 'glutton')).toBe(false);
  });

  it('a Sous-Chef needs a dish still cooking', () => {
    const state = ready(1);
    finishedPot(state);
    expect(canCome(state, 'sous-chef')).toBe(false);
    delete stoveOf(state).job;
    expect(canCome(state, 'sous-chef')).toBe(false);
  });
});

describe('zombies setting off', () => {
  const stocked = (level: number, seed = 1): GameState => {
    const state = atLevel(createInitialState(seed), level);
    state.workers = [];
    stockBrainBites(state, 50);
    return state;
  };
  const firstKind = (state: GameState) => state.customers[0]?.kind;

  it('are rolled for: some seeds bring a VIP, most a normal zombie', () => {
    const kinds = Array.from({ length: 1500 }, (_, seed) => {
      const state = stocked(3, seed);
      tick(state);
      return firstKind(state);
    });
    expect(new Set(kinds)).toEqual(new Set(['normal', 'glutton', 'high-roller']));
    expect(kinds.filter((k) => k === 'normal').length).toBeGreaterThan(1450);
  });

  it('are all the forced VIP in dev mode, even below its level', () => {
    const state = stocked(1);
    runTicks(state, ticksFor(30_000), { forcedKind: 'high-roller' });
    expect(state.customers.map((c) => c.kind)).toEqual(['high-roller', 'high-roller']);
  });

  it('come the same way whether or not a VIP is forced: only the kind differs', () => {
    const [plain, forced] = [stocked(1), stocked(1)];
    runTicks(plain, 100);
    runTicks(forced, 100, { forcedKind: 'high-roller' });
    forced.customers.forEach((c, i) => {
      c.kind = 'normal';
      c.look = plain.customers[i]!.look;
    });
    expect(forced).toEqual(plain);
  });

  it('a forced Wandering Chef comes as one', () => {
    const state = stocked(10);
    tick(state, { forcedKind: 'wandering-chef' });
    expect(firstKind(state)).toBe('wandering-chef');
  });
});

describe("the High Roller's tip", () => {
  const plain = owning();
  const pizza = (state: GameState, waitedMs: number) =>
    pays(state, 'spiderPizzaSlice', waitedMs, 'high-roller');

  it('is 100 times the normal tip; the price is not multiplied', () => {
    expect(HIGH_ROLLER_TIP).toBe(100);
    expect(pays(plain, 'spiderPizzaSlice', 0)).toBe(5 + 2.5);
    expect(pizza(plain, 0)).toBe(5 + 250);
  });

  it('shrinks with the wait like any tip, down to nothing', () => {
    expect(pizza(plain, PATIENCE_MS / 2)).toBe(5 + 125);
    expect(pizza(plain, PATIENCE_MS)).toBe(5);
  });

  it('never falls below half with Regulars', () => {
    expect(pizza(owning('dining-big'), PATIENCE_MS)).toBe(5 + 125);
  });

  it('grows with the bonuses to tips', () => {
    expect(pizza(owning('dining-2'), 0)).toBeCloseTo(5 + 5 * 0.53 * 100);
  });

  it('is paid in coins when it has eaten', () => {
    const state = owning();
    const zombie = seatZombie(state);
    zombie.kind = 'high-roller';
    zombie.stage = 'eating';
    const before = state.coins;
    runUntil(state, () => zombie.stage === 'leaving');
    expect(state.coins - before).toBe(2 + 100);
  });
});

describe("the Sous-Chef's cut", () => {
  const H = 60 * 60_000;
  const cooking = (
    remainingMs: number,
    recipeId: 'brainBurger' | 'spiderPizzaSlice' = 'brainBurger',
  ) => ({
    recipeId,
    servings: 8,
    remainingMs,
    totalMs: 10 * H,
  });
  const sit = (state: GameState) => {
    const events: SimEvent[] = [];
    vipSeated(state, 'sous-chef', events);
    return events;
  };

  it('takes 2 h off the dish cooking with the most time left, and says which', () => {
    const state = createInitialState();
    stoveOf(state).job = cooking(5 * H);
    const second = { ...stoveOf(state), id: 9_999 };
    state.items.push({ ...second, job: cooking(3 * H, 'spiderPizzaSlice') });
    const events = sit(state);
    expect(stoveOf(state).job?.remainingMs).toBe(3 * H);
    expect(state.items.at(-1)).toMatchObject({ job: { remainingMs: 3 * H } });
    expect(events).toEqual([{ kind: 'sousChefCut', recipeId: 'brainBurger' }]);
  });

  it('a dish with less than 2 h left finishes at once', () => {
    const state = createInitialState();
    stoveOf(state).job = cooking(H / 2);
    sit(state);
    expect(stoveOf(state).job?.remainingMs).toBe(0);
  });

  it('does nothing when no dish is cooking', () => {
    const state = createInitialState();
    expect(sit(state)).toEqual([]);
  });
});
