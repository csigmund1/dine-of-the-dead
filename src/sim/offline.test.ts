import { describe, expect, it } from 'vitest';
import { createCustomer, EAT_MS } from './customers';
import type { SimEvent } from './ledger';
import { xpForLevel } from './levels';
import {
  catchUp,
  EXACT_CATCH_UP_MS,
  OFFLINE_WORKER_MS,
  offlineServingsPerMs,
  type AwaySummary,
} from './offline';
import { RECIPES } from './recipes';
import { deserialize, serialize } from './save';
import { createInitialState, runTicks, type GameState } from './state';
import {
  counterOf,
  firstWorker,
  noArrivals,
  stockBrainBites,
  stoveOf,
  ticksFor,
} from './testUtils';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const copy = (state: GameState): GameState => deserialize(serialize(state, 0))!.state;

function summaryOf(events: SimEvent[]): AwaySummary {
  const last = events.at(-1);
  if (last?.kind !== 'away') throw new Error('no away summary');
  return last.summary;
}

describe('catching up on time away', () => {
  it('runs a short gap tick by tick, exactly as if the game had been open', () => {
    const state = createInitialState(7);
    stockBrainBites(state, 8);
    const open = copy(state);

    const events = catchUp(state, EXACT_CATCH_UP_MS);
    const openEvents = runTicks(open, ticksFor(EXACT_CATCH_UP_MS));

    expect(state).toEqual(open);
    expect(events).toEqual(openEvents);
    expect(events.some((e) => e.kind === 'away')).toBe(false);
  });

  it('8 hours away: the food on the counter is sold at the base price, then the restaurant closes', () => {
    const state = createInitialState(7);
    stockBrainBites(state, 150);
    const start = { coins: state.coins, xp: state.xp };

    const events = catchUp(state, 8 * HOUR);
    const summary = summaryOf(events);

    expect(state.simTimeMs).toBe(8 * HOUR);
    expect(counterOf(state).dish).toBeUndefined();
    expect(state.coins - start.coins).toBe(150 * RECIPES.brainBites.price); // no tips
    expect(summary).toEqual({
      awayMs: 8 * HOUR,
      coins: 150 * RECIPES.brainBites.price,
      servings: 150,
      dishes: 0,
      xp: 150,
      soldOut: true,
    });
    // 150 XP reaches level 4: the levels are granted and reported before the summary.
    expect(state.level).toBe(4);
    expect(events.filter((e) => e.kind === 'levelUp').map((e) => e.level)).toEqual([2, 3, 4]);
    expect(state.customers).toEqual([]);
    // Back from the absence, with no food no one comes in.
    runTicks(state, ticksFor(MINUTE));
    expect(state.customers).toEqual([]);
  });

  it('sells no faster than the seats, workers and arrivals allow', () => {
    const state = createInitialState(7);
    stockBrainBites(state, 10_000);
    // One worker is the slowest part of the starting restaurant (2 seats, level 1).
    expect(offlineServingsPerMs(state)).toBe(1 / OFFLINE_WORKER_MS);

    const summary = summaryOf(catchUp(state, HOUR));

    expect(summary.servings).toBe(HOUR / OFFLINE_WORKER_MS);
    expect(summary.soldOut).toBe(false);
    expect(counterOf(state).dish?.servings).toBe(10_000 - summary.servings);
  });

  it('sells no more than the open restaurant would in the same time', () => {
    const away = createInitialState(7);
    stockBrainBites(away, 10_000);
    const open = copy(away);

    const summary = summaryOf(catchUp(away, HOUR));
    runTicks(open, ticksFor(HOUR));

    const soldOpen = 10_000 - (counterOf(open).dish?.servings ?? 0);
    expect(summary.servings).toBeGreaterThan(soldOpen / 2);
    expect(summary.servings).toBeLessThanOrEqual(soldOpen);
  });

  it('sells nothing with no workers or no seats', () => {
    const noStaff = createInitialState(7);
    stockBrainBites(noStaff, 100);
    noStaff.workers = [];
    expect(summaryOf(catchUp(noStaff, 8 * HOUR)).servings).toBe(0);

    const noSeats = createInitialState(7);
    stockBrainBites(noSeats, 100);
    noSeats.items = noSeats.items.filter((i) => i.kind !== 'chair');
    expect(summaryOf(catchUp(noSeats, 8 * HOUR)).servings).toBe(0);
    expect(counterOf(noSeats).dish?.servings).toBe(100);
  });

  it('keeps cooking: a dish finishes without its cook and waits on the stove', () => {
    const state = noArrivals(createInitialState(7));
    stoveOf(state).job = { recipeId: 'gutbucketStew', remainingMs: HOUR, totalMs: HOUR };

    const summary = summaryOf(catchUp(state, 8 * HOUR));

    expect(stoveOf(state).job).toEqual({
      recipeId: 'gutbucketStew',
      remainingMs: 0,
      totalMs: HOUR,
    });
    expect(counterOf(state).dish).toBeUndefined(); // not carried to the counter while away
    expect(summary).toMatchObject({ dishes: 1, xp: RECIPES.gutbucketStew.xp });
    // Back in the game, a worker takes the pot to the counter as usual.
    runTicks(state, ticksFor(MINUTE));
    expect(counterOf(state).dish).toEqual({ recipeId: 'gutbucketStew', servings: 60 });
  });

  it('counts down a dish that does not finish while away', () => {
    const state = noArrivals(createInitialState(7));
    stoveOf(state).job = { recipeId: 'eyeballPie', remainingMs: 4 * HOUR, totalMs: 4 * HOUR };

    const summary = summaryOf(catchUp(state, HOUR));

    expect(stoveOf(state).job?.remainingMs).toBe(3 * HOUR);
    expect(summary).toMatchObject({ dishes: 0, xp: 0 });
  });

  it('first lets the zombies inside finish and the workers put down what they carry', () => {
    const state = createInitialState(7);
    // A zombie eating at the first chair pays (with its tip) before the door closes on it.
    const chair = state.items.find((i) => i.kind === 'chair')!;
    state.customers.push({
      ...createCustomer(state.nextCustomerId++, chair.id, 'brainBites'),
      pos: { ...chair.tile },
      path: [],
      stage: 'eating',
      eatingMs: EAT_MS - 1000,
    });
    // A worker holding a finished pot takes it to the counter, where it is then sold.
    const worker = firstWorker(state);
    stoveOf(state).job = { recipeId: 'brainBites', remainingMs: 0, totalMs: MINUTE };
    worker.task = { kind: 'deliver', stationId: stoveOf(state).id, counterId: null };
    const start = state.coins;

    const summary = summaryOf(catchUp(state, 8 * HOUR));

    expect(state.customers).toEqual([]);
    expect(worker.carrying).toBeNull();
    expect(counterOf(state).dish).toBeUndefined(); // all 8 servings sold
    expect(summary.servings).toBe(1 + 8);
    expect(summary.coins).toBe(state.coins - start);
    expect(summary.coins).toBeGreaterThan(9 * RECIPES.brainBites.price); // the first zombie tipped
  });

  it('reaches levels from the XP earned while away', () => {
    const state = createInitialState(7);
    state.xp = xpForLevel(2) - 1;
    stockBrainBites(state, 1);

    const events = catchUp(state, HOUR);

    expect(state.level).toBe(2);
    expect(state.knownRecipes).toContain('fingerFries');
    expect(events.map((e) => e.kind)).toEqual(['levelUp', 'away']);
  });

  it('a long absence is cheap: a month away does not run every tick', () => {
    const state = createInitialState(7);
    stockBrainBites(state, 1000);
    const started = performance.now();
    catchUp(state, 30 * 24 * HOUR); // 25.9 million ticks if run one by one
    expect(performance.now() - started).toBeLessThan(200);
    expect(state.simTimeMs).toBe(30 * 24 * HOUR);
  });

  it('is deterministic and survives a save and load in between', () => {
    const a = createInitialState(7);
    stockBrainBites(a, 40);
    runTicks(a, 300);
    const b = copy(a);
    catchUp(a, 8 * HOUR);
    catchUp(b, 8 * HOUR);
    expect(b).toEqual(a);
  });

  it('does nothing for no time or negative time', () => {
    const state = createInitialState(7);
    const before = copy(state);
    expect(catchUp(state, 0)).toEqual([]);
    expect(catchUp(state, -5 * HOUR)).toEqual([]);
    expect(state).toEqual(before);
  });
});
