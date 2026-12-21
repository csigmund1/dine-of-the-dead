import { describe, expect, it } from 'vitest';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { finishedPot, atLevel, seatZombie, stockBrainBites, stoveOf, ticksFor } from './testUtils';
import { canCome, rollKind, VIP_KINDS, vipForRoll, type VipKind } from './vips';

describe('the VIP roll', () => {
  it.each([
    [0, 'glutton'],
    [0.0199, 'glutton'],
    [0.0201, 'high-roller'],
    [0.0399, 'high-roller'],
    [0.0401, 'sous-chef'],
    [0.0449, 'sous-chef'],
    [0.0451, 'wandering-chef'],
    [0.0499, 'wandering-chef'],
    [0.0501, undefined],
    [0.999, undefined],
  ])('a roll of %d lands on %s', (roll, kind) => {
    expect(vipForRoll(roll)).toBe(kind);
  });

  it('sends High Rollers from level 3, about 2 in 100 zombies', () => {
    const share = (level: number) => {
      const state = atLevel(createInitialState(), level);
      const kinds = Array.from({ length: 10_000 }, () => rollKind(state));
      return kinds.filter((k) => k === 'high-roller').length / kinds.length;
    };
    expect(share(2)).toBe(0);
    expect(share(3)).toBeGreaterThan(0.015);
    expect(share(3)).toBeLessThan(0.025);
  });

  it('sends a normal zombie for the VIPs not built yet', () => {
    const state = atLevel(createInitialState(), 10);
    stockBrainBites(state, 50);
    const kinds = new Set(Array.from({ length: 10_000 }, () => rollKind(state)));
    expect(kinds).toEqual(new Set(['normal', 'high-roller']));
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

  it('are rolled for: some seeds bring a High Roller, most a normal zombie', () => {
    const kinds = Array.from({ length: 300 }, (_, seed) => {
      const state = stocked(3, seed);
      tick(state);
      return firstKind(state);
    });
    expect(new Set(kinds)).toEqual(new Set(['normal', 'high-roller']));
  });

  it('are all the forced VIP in dev mode, even below its level', () => {
    const state = stocked(1);
    runTicks(state, ticksFor(30_000), { forcedVip: 'high-roller' });
    expect(state.customers.map((c) => c.kind)).toEqual(['high-roller', 'high-roller']);
  });

  it('come the same way whether or not a VIP is forced: only the kind differs', () => {
    const [plain, forced] = [stocked(1), stocked(1)];
    runTicks(plain, 100);
    runTicks(forced, 100, { forcedVip: 'high-roller' });
    for (const c of forced.customers) c.kind = 'normal';
    expect(forced).toEqual(plain);
  });

  it('a forced VIP that is not built yet comes as a normal zombie', () => {
    for (const forcedVip of VIP_KINDS.filter((k) => k !== 'high-roller')) {
      const state = stocked(10);
      tick(state, { forcedVip });
      expect(firstKind(state)).toBe('normal');
    }
  });
});
