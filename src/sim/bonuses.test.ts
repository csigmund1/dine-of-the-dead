import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { cookbookPages } from './cookbook';
import { EAT_MS, patienceMs, PATIENCE_MS, payment } from './customers';
import { dishTerms, startCooking } from './kitchen';
import { NODE_IDS, SKILL_NODES, type NodeId, type Stat } from './skillNodes';
import { bonus } from './bonuses';
import { createInitialState, tick, type GameState } from './state';
import {
  arrivalGap,
  counterOf,
  finishedPot,
  firstWorker,
  frontOf,
  noArrivals,
  runUntil,
  seatZombie,
  stockBrainBites,
  stoveOf,
} from './testUtils';
import { sendWorker } from './workers';

/** A new game owning these nodes, however they are joined. */
function owning(...ids: readonly NodeId[]): GameState {
  const state = noArrivals(createInitialState());
  state.ownedNodes = [...ids];
  return state;
}

const wholeTree = (): GameState => owning(...NODE_IDS);

/** The nodes that add to `stat`. */
const nodesFor = (stat: Stat): NodeId[] =>
  SKILL_NODES.filter((n) => 'stat' in n.effect && n.effect.stat === stat).map((n) => n.id);

describe('bonuses', () => {
  it.each<[Stat, number]>([
    ['cookTime', -0.31],
    ['dishCost', -0.15],
    ['servings', 0.15],
    ['workerSpeed', 0.5],
    ['handling', 0.6],
    ['patience', 0.3],
    ['maxTip', 0.28],
    ['eatSpeed', 0.25],
    ['customerSpeed', 0.5],
    ['arrivals', 0.28],
  ])('%s: none without nodes, %f with the whole tree', (stat, total) => {
    expect(bonus(owning(), stat)).toBeCloseTo(0);
    expect(bonus(wholeTree(), stat)).toBeCloseTo(total);
  });

  it('dishes cook faster, cost less and hold more, as the cookbook shows', () => {
    const state = wholeTree();
    const terms = { cost: 9, cookMs: 41_400, servings: 9 }; // from 8.5 coins and 9.2 servings
    expect(dishTerms(state, 'brainBurger')).toEqual(terms);
    expect(cookbookPages(state, 'graveyardGrill')[0]).toMatchObject(terms);
    expect(dishTerms(state, 'brainBurger', 10_000).cookMs).toBe(6900); // dev mode's cook time too

    const { coins } = state;
    startCooking(state, stoveOf(state).id, 'brainBurger');
    expect(state.coins).toBe(coins - terms.cost);
    expect(stoveOf(state).job).toMatchObject({ totalMs: 41_400, servings: 9 });
  });

  it('a pot keeps the servings it was started with when the tree is reset', () => {
    const state = owning('kitchen-right');
    startCooking(state, stoveOf(state).id, 'brainBurger', 1000);
    state.ownedNodes = [];
    runUntil(state, () => counterOf(state).dish !== undefined);
    expect(counterOf(state).dish?.servings).toBe(9);
  });

  it('workers walk faster', () => {
    const ticksAcross = (state: GameState): number => {
      const worker = firstWorker(state);
      worker.pos = { col: 5, row: 5 };
      sendWorker(state, worker.id, { col: 5, row: 2 });
      return runUntil(state, () => worker.path.length === 0);
    };
    expect(ticksAcross(owning())).toBe(15); // 3 tiles at 2 tiles per second
    // At 3 tiles per second: 10 ticks, or 11 where the steps of 0.3 fall a hair short.
    expect(ticksAcross(owning(...nodesFor('workerSpeed')))).toBeLessThanOrEqual(11);
  });

  it('every handling node saves a tick at each pick-up and drop-off', () => {
    const ticksHandling = (count: number): number => {
      const state = owning(...nodesFor('handling').slice(0, count));
      finishedPot(state);
      firstWorker(state).pos = frontOf(stoveOf(state));
      runUntil(state, () => firstWorker(state).handling !== null);
      return 1 + runUntil(state, () => firstWorker(state).handling === null);
    };
    expect([0, 1, 2, 3].map(ticksHandling)).toEqual([9, 8, 7, 6]);
  });

  it('zombies wait longer, and their tip shrinks more slowly', () => {
    const state = owning(...nodesFor('patience'));
    expect(patienceMs(state)).toBeCloseTo(78_000);
    const zombie = seatZombie(state, PATIENCE_MS + 10_000);
    tick(state);
    expect(zombie.stage).toBe('waiting');
    zombie.waitedMs = patienceMs(state);
    tick(state);
    expect(zombie.stage).toBe('leaving');
    expect(payment(state, 'brainBurger', PATIENCE_MS)).toBeGreaterThan(2);
  });

  it('zombies tip more', () => {
    expect(payment(owning('dining-2'), 'brainBurger', 0)).toBeCloseTo(2 + 2 * 0.53);
    expect(payment(wholeTree(), 'brainBurger', 0)).toBeCloseTo(3.56);
  });

  it('zombies eat faster', () => {
    const ticksEating = (state: GameState): number => {
      const zombie = seatZombie(state);
      zombie.stage = 'eating';
      return runUntil(state, () => zombie.stage === 'leaving');
    };
    expect(ticksEating(owning())).toBe(EAT_MS / TICK_MS);
    expect(ticksEating(owning('dining-left'))).toBe(80);
  });

  it('zombies walk in faster', () => {
    const ticksIn = (state: GameState): number => {
      state.workers = [];
      state.nextArrivalMs = 0;
      stockBrainBites(state, 1);
      return runUntil(state, () => state.customers[0]?.stage === 'waiting');
    };
    const base = ticksIn(owning());
    expect(ticksIn(owning(...nodesFor('customerSpeed')))).toBeCloseTo(base / 1.5, -1);
  });

  it('zombies come more often, on top of the level', () => {
    // At level 6 they come 1.5 times as often as at level 1.
    expect(arrivalGap(6) / arrivalGap(6, nodesFor('arrivals'))).toBeCloseTo(1.78 / 1.5, 2);
  });
});
