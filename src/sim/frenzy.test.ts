import { describe, expect, it } from 'vitest';
import { serveCustomer } from './customers';
import {
  BUBBLE_CHANCE,
  BUBBLE_MS,
  FAVORITE_POINTS,
  fillMeter,
  FRENZY_BUBBLE_CHANCE,
  FRENZY_MS,
  FRENZY_SPECIALS,
  FRENZY_TIPS,
  frenzyTips,
  newFrenzy,
  POP_POINTS,
  popBubble,
  SERVED_POINTS,
  SPECIAL_POINTS,
  tierOf,
  TIER_TIPS,
  type BubbleKind,
  type Frenzy,
} from './frenzy';
import { isSpecial } from './looks';
import { deserialize, serialize } from './save';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { arrivalGap, noArrivals, pays, seatZombie, stockBrainBites, ticksFor } from './testUtils';

/** A diner where nobody serves and no zombies come in by themselves. */
function diner(): { state: GameState; frenzy: Frenzy } {
  const state = noArrivals(createInitialState());
  state.workers = [];
  tick(state); // sets how much the meter holds
  return { state, frenzy: state.frenzy };
}

function bubbleOver(state: GameState, frenzy: Frenzy, kind: BubbleKind): number {
  const zombie = seatZombie(state);
  zombie.stage = 'eating';
  const id = frenzy.nextBubbleId++;
  frenzy.bubbles.push({ id, customerId: zombie.id, kind, ageMs: 0 });
  return id;
}

/** A diner in which a frenzy has just begun. */
function inFrenzy() {
  const { state, frenzy } = diner();
  fillMeter(state);
  tick(state);
  return { state, frenzy };
}

describe('the meter', () => {
  it('fills with each zombie served, more for a VIP, and is knocked down by a walkout', () => {
    const { state, frenzy } = diner();
    serveCustomer(state, seatZombie(state));
    expect(frenzy.meter).toBe(SERVED_POINTS);
    serveCustomer(state, { ...seatZombie(state), kind: 'high-roller' });
    expect(frenzy.meter).toBe(SERVED_POINTS + SPECIAL_POINTS);
    state.customers = [];
    seatZombie(state, 60_000);
    tick(state);
    expect(frenzy.meter).toBe(0);
  });

  it('fills more for a special, and most for one given its favorite', () => {
    const { state, frenzy } = diner();
    serveCustomer(state, { ...seatZombie(state), look: 'zombie-cop' });
    expect(frenzy.meter).toBe(SPECIAL_POINTS);
    serveCustomer(state, { ...seatZombie(state), look: 'zombie-farmer', order: 'wormHotdog' });
    expect(frenzy.meter).toBe(SPECIAL_POINTS + FAVORITE_POINTS);
  });

  it('drains all the time, faster from the second tier on', () => {
    const drained = (share: number) => {
      const { state, frenzy } = diner();
      const before = (frenzy.meter = frenzy.full * share);
      tick(state);
      return before - frenzy.meter;
    };
    expect(drained(0.2)).toBeGreaterThan(0);
    expect(drained(0.5)).toBeGreaterThan(drained(0.2) * 2);
  });

  it('raises tips with its tiers, and doubles them in a frenzy', () => {
    const { state, frenzy } = diner();
    const price = pays(state, 'brainBurger', 60_000);
    const tipAt = (share: number) => {
      frenzy.meter = frenzy.full * share;
      return pays(state, 'brainBurger', 0) - price;
    };
    const plain = tipAt(0);
    expect(tierOf(frenzy)).toBe(0);
    expect(tipAt(0.5) / plain).toBeCloseTo(TIER_TIPS[1]);
    expect(tipAt(0.9) / plain).toBeCloseTo(TIER_TIPS[2]);
    frenzy.isOn = true;
    expect(tipAt(0.1) / plain).toBeCloseTo(FRENZY_TIPS);
  });
});

describe('a frenzy', () => {
  it('starts by itself when the meter is full, and burns down in a minute if nothing is popped', () => {
    const { state, frenzy } = inFrenzy();
    runTicks(state, ticksFor(FRENZY_MS) - 1);
    expect(frenzy.isOn).toBe(true);
    runTicks(state, 2);
    expect(frenzy).toMatchObject({ isOn: false, meter: 0 });
    expect(frenzyTips(state)).toBe(1);
  });

  it('is not fed by serving', () => {
    const { state, frenzy } = inFrenzy();
    const before = frenzy.meter;
    serveCustomer(state, seatZombie(state));
    expect(frenzy.meter).toBe(before);
  });

  it('always ends, however much is popped', () => {
    const { state, frenzy } = inFrenzy();
    let ticks = 0;
    for (; frenzy.isOn && ticks < 10_000; ticks++) {
      tick(state);
      if (ticks % 5 === 0) popBubble(state, bubbleOver(state, frenzy, 'coin'));
      state.customers = state.customers.slice(-1);
    }
    expect(ticks).toBeGreaterThan(ticksFor(FRENZY_MS) * 1.5);
    expect(ticks).toBeLessThanOrEqual(ticksFor(FRENZY_MS) * 3);
  });

  it('brings twice as many specials', () => {
    const specials = (isOn: boolean) => {
      const state = createInitialState(7);
      state.workers = [];
      stockBrainBites(state, 5000);
      let seen = 0;
      for (let i = 0; i < 4000; i++) {
        state.frenzy = { ...newFrenzy(), full: 100, meter: 50, isOn };
        state.nextArrivalMs = 0;
        state.customers = [];
        tick(state, { forcedKind: 'normal' });
        if (isSpecial(state.customers[0]!.look)) seen++;
      }
      return seen;
    };
    expect(specials(true) / specials(false)).toBeCloseTo(FRENZY_SPECIALS, 0);
  });

  it('brings zombies three times as often', () => {
    const state = createInitialState(7);
    state.workers = [];
    stockBrainBites(state, 8);
    state.frenzy = { ...newFrenzy(), full: 100, meter: 50, isOn: true };
    tick(state);
    expect(state.nextArrivalMs - state.simTimeMs).toBeCloseTo(arrivalGap(1) / 3, -1);
  });
});

describe('popping a bubble', () => {
  it.each([
    ['coin', 1, 0],
    ['xp', 0, 1],
    ['frenzy', 0, 0],
  ] as const)('a %s bubble gives %i coins, %i XP and its points, once', (kind, coins, xp) => {
    const { state, frenzy } = diner();
    const before = { coins: state.coins, xp: state.xp };
    const id = bubbleOver(state, frenzy, kind);
    expect(popBubble(state, id)).toMatchObject({ coins, xp });
    expect(state.coins - before.coins).toBe(coins);
    expect(state.xp - before.xp).toBe(xp);
    expect(frenzy.meter).toBe(POP_POINTS[kind]);
    expect(popBubble(state, id)).toBeNull();
  });

  it('pushes a frenzy back up, a little less each time', () => {
    const { state, frenzy } = inFrenzy();
    frenzy.meter = frenzy.full / 2;
    const push = () => {
      const before = frenzy.meter;
      popBubble(state, bubbleOver(state, frenzy, 'coin'));
      return frenzy.meter - before;
    };
    const first = push();
    expect(first).toBeGreaterThan(0);
    expect(push()).toBeLessThan(first);
    expect(frenzy.combo).toBe(2);
  });

  it('one that fades ends the combo', () => {
    const { state, frenzy } = inFrenzy();
    popBubble(state, bubbleOver(state, frenzy, 'coin'));
    expect(frenzy.combo).toBe(1);
    bubbleOver(state, frenzy, 'coin');
    runTicks(state, ticksFor(BUBBLE_MS) - 1);
    expect(frenzy.bubbles).toHaveLength(1);
    tick(state);
    expect(frenzy).toMatchObject({ combo: 0, bubbles: [] });
  });
});

describe('where bubbles come', () => {
  it.each([
    ['a few zombies', false, BUBBLE_CHANCE],
    ['more of them in a frenzy', true, FRENZY_BUBBLE_CHANCE],
  ] as const)('over %s as they start to eat', (_, isOn, chance) => {
    const { state, frenzy } = diner();
    frenzy.isOn = isOn;
    for (let i = 0; i < 1000; i++) serveCustomer(state, seatZombie(state));
    expect(frenzy.bubbles.length / 1000).toBeCloseTo(chance, 1);
  });

  it('is gone when the zombie has finished eating', () => {
    const { state, frenzy } = diner();
    bubbleOver(state, frenzy, 'coin');
    tick(state);
    expect(frenzy.bubbles).toHaveLength(1);
    for (const zombie of state.customers) zombie.stage = 'leaving';
    tick(state);
    expect(frenzy.bubbles).toEqual([]);
  });
});

it('is saved: a frenzy goes on after a reload', () => {
  const { state, frenzy } = inFrenzy();
  bubbleOver(state, frenzy, 'xp');
  expect(deserialize(serialize(state, 0))?.state.frenzy).toEqual(frenzy);
});
