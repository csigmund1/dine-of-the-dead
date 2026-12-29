import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { customerTable, EAT_MS, PATIENCE_MS, SERVE_XP } from './customers';
import { placeItem } from './items';
import { startCooking } from './kitchen';
import { earn, type SimEvent } from './ledger';
import { RECIPES } from './recipes';
import { neighbor } from './grid';
import { createInitialState, runTicks, STARTING_COINS, tick, type GameState } from './state';
import {
  finishedPot,
  firstWorker,
  frontOf,
  itemOfKind,
  noArrivals,
  oneSeat,
  runUntil,
  seatZombie,
  stockBrainBites,
  ticksFor,
  pays,
} from './testUtils';

/** The starting restaurant with servings on the counter and no zombies coming in on their own. */
function restaurant(servings = 8): GameState {
  const state = createInitialState();
  noArrivals(state);
  if (servings > 0) stockBrainBites(state, servings);
  return state;
}

describe('payment', () => {
  const price = RECIPES.brainBurger.price;
  it.each([
    [0, price + 1], // the full tip: half the price
    [PATIENCE_MS / 2, price + 0.5], // half the patience, half the tip
    [PATIENCE_MS, price],
    [PATIENCE_MS * 3, price], // never less than the price
  ])('after waiting %i ms pays %i', (waited, amount) => {
    expect(pays(createInitialState(), 'brainBurger', waited)).toBe(amount);
  });

  it('tips shrink with the wait on pricier dishes too', () => {
    const state = createInitialState();
    expect(pays(state, 'spiderPizzaSlice', 0)).toBe(7.5);
    expect(pays(state, 'spiderPizzaSlice', PATIENCE_MS / 2)).toBe(6.25);
  });

  it('only whole coins are paid; the rest is kept and added to the next payment', () => {
    const state = createInitialState();
    const events: SimEvent[] = [];
    for (let i = 0; i < 10; i++) earn(state, events, { price: 2, tip: 0.1 }, 1);
    expect(state.coins).toBe(STARTING_COINS + 21);
    expect(state.coinFraction).toBeCloseTo(0);
    expect(events.map((e) => e.kind === 'paid' && e.amount)).toEqual([
      2, 2, 2, 2, 2, 2, 2, 2, 2, 3,
    ]);
  });
});

describe('serving', () => {
  /** Runs until the worker starts putting the food down; returns the zombie's table. */
  function untilServing(state: GameState) {
    const zombie = seatZombie(state);
    runUntil(state, () => firstWorker(state).handling?.kind === 'dropoff');
    return customerTable(state, zombie)!;
  }

  it('the waiter puts the food down from beside the table (not a corner), facing it', () => {
    const state = restaurant(8);
    const table = untilServing(state); // (1,3), its chair at (1,4)
    const worker = firstWorker(state);
    expect(worker.pos).toEqual({ col: 1, row: 2 }); // the nearest side from the counter
    expect(neighbor(worker.pos, worker.facing)).toEqual(table.tile);
  });

  it('the waiter goes round to the nearest side of the table that is free', () => {
    const state = restaurant(8);
    placeItem(state, 'chair', { col: 1, row: 2 });
    placeItem(state, 'chair', { col: 2, row: 3 });
    const table = untilServing(state);
    const worker = firstWorker(state);
    expect(worker.pos).toEqual({ col: 0, row: 3 });
    expect(neighbor(worker.pos, worker.facing)).toEqual(table.tile);
  });

  it('a worker takes one serving from the counter to the zombie, which then eats', () => {
    const state = restaurant(8);
    const zombie = seatZombie(state);
    tick(state);
    expect(firstWorker(state).task).toEqual({
      kind: 'serve',
      customerId: zombie.id,
      nextCustomerId: null,
    });

    runUntil(state, () => firstWorker(state).carrying !== null);
    expect(firstWorker(state).carrying).toEqual({
      kind: 'serving',
      recipeId: 'brainBurger',
      count: 1,
    });
    expect(itemOfKind(state, 'counter').dish?.servings).toBe(7);

    runUntil(state, () => zombie.stage === 'eating');
    expect(firstWorker(state).carrying).toBeNull();
    expect(state.xp).toBe(SERVE_XP);
    // The worker finishes setting the bowl down, then is free.
    runUntil(state, () => firstWorker(state).handling === null);
    expect(firstWorker(state).task).toBeNull();
  });

  it('the zombie eats, pays the price plus its tip, leaves and leaves a dirty plate', () => {
    const state = restaurant(8);
    const zombie = seatZombie(state, 10_000);
    runUntil(state, () => zombie.stage === 'eating');
    const waited = zombie.waitedMs;

    // The tick it is served on counts as its first tick of eating.
    runTicks(state, ticksFor(EAT_MS) - 2);
    expect(zombie.stage).toBe('eating');
    expect(state.coins).toBe(STARTING_COINS);
    const events = tick(state);
    expect(zombie.stage).toBe('leaving');
    const paid = Math.floor(pays(state, 'brainBurger', waited));
    expect(state.coins).toBe(STARTING_COINS + paid);
    expect(events).toEqual([{ kind: 'paid', customerId: zombie.id, amount: paid }]);
    expect(itemOfKind(state, 'table').dirtyPlates).toBe(1);
  });

  it('a worker takes the dirty plates off the table and carries them to the sink', () => {
    const state = restaurant(8);
    const table = itemOfKind(state, 'table');
    table.dirtyPlates = 2;
    tick(state);
    expect(firstWorker(state).task).toMatchObject({ kind: 'clear', tableId: table.id });

    runUntil(state, () => table.dirtyPlates === 0);
    expect(firstWorker(state).carrying).toEqual({ kind: 'plates', count: 2 });

    runUntil(state, () => firstWorker(state).task === null);
    expect(firstWorker(state).carrying).toBeNull();
    expect(firstWorker(state).pos).toEqual(frontOf(itemOfKind(state, 'sink')));
  });

  it('a table is free for zombies as soon as its plates are picked up', () => {
    const state = oneSeat(restaurant(8));
    const table = itemOfKind(state, 'table');
    table.dirtyPlates = 1;
    runUntil(state, () => firstWorker(state).carrying?.kind === 'plates');
    state.nextArrivalMs = 0;
    tick(state);
    expect(state.customers).toHaveLength(1);
  });

  it('plates go to the sink nearest their table, and it stays chosen', () => {
    const state = restaurant(8);
    const table = itemOfKind(state, 'table'); // (1,3); the first sink is at (5,0)
    const near = placeItem(state, 'sink', { col: 0, row: 2 })!;
    table.dirtyPlates = 1;
    tick(state);
    expect(firstWorker(state).task).toMatchObject({ kind: 'clear', sinkId: near.id });

    runUntil(state, () => firstWorker(state).carrying !== null);
    placeItem(state, 'sink', { col: 2, row: 3 }); // nearer now, but the worker keeps its choice
    runUntil(state, () => firstWorker(state).task === null);
    expect(firstWorker(state).pos).toEqual(frontOf(near));
  });

  it('with no sink, dirty plates stay on the table', () => {
    const state = restaurant(8);
    state.items = state.items.filter((i) => i.kind !== 'sink');
    itemOfKind(state, 'table').dirtyPlates = 1;
    runTicks(state, ticksFor(10_000));
    expect(firstWorker(state).task).toBeNull();
    expect(itemOfKind(state, 'table').dirtyPlates).toBe(1);
  });

  it('a zombie does not give up while its food is being carried to it', () => {
    const state = restaurant(8);
    const zombie = seatZombie(state);
    runUntil(state, () => firstWorker(state).carrying !== null);
    zombie.waitedMs = PATIENCE_MS - TICK_MS; // runs out on the way
    runUntil(state, () => zombie.stage !== 'waiting');
    expect(zombie.waitedMs).toBeGreaterThan(PATIENCE_MS);
    expect(zombie.stage).toBe('eating');
  });

  it('a zombie that gives up before its food is picked up leaves, and the worker stops', () => {
    const state = restaurant(8);
    state.workers[0]!.pos = { col: 5, row: 5 }; // far from the counter
    const zombie = seatZombie(state, PATIENCE_MS - 2 * TICK_MS);
    runTicks(state, 3);
    expect(zombie.stage).toBe('leaving');
    runUntil(state, () => firstWorker(state).task === null);
    expect(firstWorker(state).carrying).toBeNull();
    expect(itemOfKind(state, 'counter').dish?.servings).toBe(8);
  });

  it('no zombie sits at a table with dirty plates', () => {
    const state = createInitialState();
    state.workers = []; // nobody to clear them
    stockBrainBites(state, 8);
    for (const t of state.items) if (t.kind === 'table') t.dirtyPlates = 1;
    runTicks(state, ticksFor(30_000));
    expect(state.customers).toEqual([]);
  });
});

describe('job priority', () => {
  it('serving comes before carrying a finished pot', () => {
    const state = restaurant(8);
    finishedPot(state);
    seatZombie(state);
    tick(state);
    expect(firstWorker(state).task?.kind).toBe('serve');
  });

  it('carrying a finished pot comes before clearing, and clearing before cooking', () => {
    const state = restaurant(0);
    const stove = itemOfKind(state, 'stove');
    finishedPot(state);
    itemOfKind(state, 'table').dirtyPlates = 1;
    tick(state);
    expect(firstWorker(state).task?.kind).toBe('deliver');

    runUntil(state, () => firstWorker(state).task === null);
    startCooking(state, stove.id, 'brainBurger', 3000);
    tick(state);
    expect(firstWorker(state).task?.kind).toBe('clear');
    runUntil(state, () => firstWorker(state).task?.kind === 'cook');
  });
});

describe('the full loop', () => {
  it('cook, stock, a zombie comes in, is served, pays, leaves; the plate is cleared', () => {
    const state = createInitialState();
    startCooking(state, itemOfKind(state, 'stove').id, 'brainBurger', 3000);
    runUntil(state, () => state.customers.length > 0, 1000);
    const zombie = state.customers[0]!;
    runUntil(state, () => zombie.stage === 'eating', 1000);
    runUntil(state, () => !state.customers.includes(zombie), 1000);

    const paid = Math.floor(pays(state, 'brainBurger', zombie.waitedMs));
    expect(state.coins).toBeGreaterThanOrEqual(STARTING_COINS - RECIPES.brainBurger.cost + paid);
    expect(state.xp).toBeGreaterThanOrEqual(RECIPES.brainBurger.xp + SERVE_XP);
    runUntil(state, () => state.items.every((i) => i.kind !== 'table' || i.dirtyPlates === 0));
  });
});
