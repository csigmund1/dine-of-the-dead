import { describe, expect, it } from 'vitest';
import { SHOP, SHOP_KINDS } from './catalog';
import { sellCheck, sellItem, sellPrice } from './sell';
import { buyItem } from './shop';
import { createInitialState, tick, type GameState } from './state';
import {
  counterOf,
  finishedPot,
  itemOfKind,
  noArrivals,
  placeAnyway,
  rich,
  seatZombie,
  stockBrainBites,
  stoveOf,
  ticksFor,
} from './testUtils';

/** A new game with a second stove, counter and sink, so none of the first is the last one. */
function twoOfEach(): GameState {
  const state = noArrivals(createInitialState());
  placeAnyway(state, 'stove', { col: 2, row: 0 });
  placeAnyway(state, 'counter', { col: 4, row: 0 });
  placeAnyway(state, 'sink', { col: 0, row: 0 });
  return state;
}

describe('selling furniture', () => {
  it('pays half of what each kind costs', () => {
    for (const kind of SHOP_KINDS) expect(sellPrice(kind)).toBe(SHOP[kind].price / 2);
  });

  it('takes the item off the floor and adds the coins', () => {
    const state = rich(3);
    const { coins } = state;
    const sink = buyItem(state, 'sink', 'midnight');
    if (typeof sink === 'string') throw new Error(sink);
    expect(sellItem(state, sink.id)).toBe('ok');
    expect(state.items).not.toContain(sink);
    expect(state.coins).toBe(coins - SHOP.sink.price / 2);
    expect(sellItem(state, sink.id)).toBe('noItem');
  });

  it('keeps the last one of every kind, in any style', () => {
    const state = createInitialState();
    for (const kind of ['stove', 'counter', 'sink'] as const)
      expect(sellCheck(state, itemOfKind(state, kind).id).result).toBe('lastOne');
    expect(sellItem(state, itemOfKind(state, 'table').id)).toBe('ok');
    expect(sellCheck(state, itemOfKind(state, 'table').id).result).toBe('lastOne');
  });

  it('refuses while anything would be lost with it, and changes nothing', () => {
    const state = twoOfEach();
    finishedPot(state);
    stockBrainBites(state, 3);
    const table = itemOfKind(state, 'table');
    table.dirtyPlates = 1;
    const before = structuredClone(state);
    expect(sellItem(state, stoveOf(state).id)).toBe('cooking');
    expect(sellItem(state, counterOf(state).id)).toBe('hasFood');
    expect(sellItem(state, table.id)).toBe('dirtyPlates');
    expect(state).toEqual(before);
  });

  it('refuses a chair a zombie has picked and the table it faces, until the zombie leaves', () => {
    const state = twoOfEach();
    const [chair, table] = [itemOfKind(state, 'chair'), itemOfKind(state, 'table')];
    const zombie = seatZombie(state);
    expect(sellCheck(state, chair.id).result).toBe('inUse');
    expect(sellCheck(state, table.id).result).toBe('inUse');
    // On its way there is enough.
    zombie.stage = 'arriving';
    zombie.pos = { col: 0, row: 5 };
    expect(sellCheck(state, chair.id).result).toBe('inUse');
    state.customers = [];
    expect(sellCheck(state, chair.id).result).toBe('ok');
    expect(sellCheck(state, table.id).result).toBe('ok');
  });

  it('a worker on the way to a counter that is sold takes the pot to another', () => {
    const state = twoOfEach();
    finishedPot(state);
    const target = () => {
      const task = state.workers[0]?.task;
      return task?.kind === 'deliver' ? task.counterId : null;
    };
    for (let i = 0; i < ticksFor(30_000) && target() === null; i++) tick(state);
    const sold = target();
    if (sold === null) throw new Error('no counter picked');
    expect(sellItem(state, sold)).toBe('ok');
    for (let i = 0; i < ticksFor(30_000) && !counterOf(state).dish; i++) tick(state);
    expect(counterOf(state).dish).toMatchObject({ recipeId: 'brainBurger' });
  });
});
