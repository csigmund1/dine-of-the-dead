import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES, isOnFloor, neighbor } from './grid';
import { itemAt } from './occupancy';
import { placeItem, SHOP, type ItemKind } from './items';
import { buyCheck, buyItem, SHOP_KINDS, shopOptions } from './shop';
import { createInitialState, type GameState } from './state';
import { atLevel } from './testUtils';

/** A rich restaurant at `level`. */
function rich(level = 1): GameState {
  const state = atLevel(createInitialState(), level);
  state.coins = 10_000;
  return state;
}

describe('the shop', () => {
  it('sells every kind of item', () => {
    expect([...SHOP_KINDS].sort()).toEqual(
      (['chair', 'counter', 'oven', 'sink', 'stove', 'table'] satisfies ItemKind[]).sort(),
    );
  });

  it('buying pays and places the item on a free tile', () => {
    const state = rich();
    const before = state.items.length;
    const table = buyItem(state, 'table');
    if (typeof table === 'string') throw new Error(table);
    expect(table.kind).toBe('table');
    expect(table.dirtyPlates).toBe(0);
    expect(state.items).toHaveLength(before + 1);
    expect(state.coins).toBe(10_000 - SHOP.table.price);
  });

  it('puts new items near the middle of the floor', () => {
    const state = rich();
    const item = buyItem(state, 'chair');
    if (typeof item === 'string') throw new Error(item);
    expect(item.tile).toEqual({ col: 3, row: 2 }); // (2,2) has the worker; ties: lowest row
  });

  it('items unlock with the level', () => {
    const state = rich(1);
    expect(buyCheck(state, 'stove')).toBe('needsLevel');
    expect(buyItem(state, 'oven')).toBe('needsLevel');
    atLevel(state, SHOP.stove.level);
    expect(buyCheck(state, 'stove')).toBe('ok');
    atLevel(state, SHOP.oven.level);
    expect(buyCheck(state, 'oven')).toBe('ok');
  });

  it('refuses without enough coins and changes nothing', () => {
    const state = createInitialState();
    state.coins = SHOP.counter.price - 1;
    const before = structuredClone(state);
    expect(buyItem(state, 'counter')).toBe('notEnoughCoins');
    expect(state).toEqual(before);
  });

  it('refuses when every free tile would be boxed in, and changes nothing', () => {
    const state = rich();
    state.workers = [];
    for (let row = 0; row < state.floorSize; row++) {
      for (let col = 0; col < state.floorSize; col++) placeItem(state, 'chair', { col, row });
    }
    state.items = state.items.filter((i) => !(i.tile.col === 2 && i.tile.row === 2));
    // (2,2) is the only empty tile: an item there would leave no way in.
    const before = structuredClone(state);
    expect(buyItem(state, 'table')).toBe('noRoom');
    expect(state).toEqual(before);
  });

  it('never boxes a new item in, filling the floor until no tile is left', () => {
    const state = rich(6);
    let bought = 0;
    for (let item = buyItem(state, 'counter'); typeof item !== 'string'; bought++) {
      const { tile } = item;
      const ways = DIRECTION_NAMES.map((d) => neighbor(tile, d)).filter(
        (t) => isOnFloor(t, state.floorSize) && !itemAt(state, t),
      );
      expect(ways.length).toBeGreaterThan(0);
      item = buyItem(state, 'counter');
    }
    expect(bought).toBeGreaterThan(5);
  });

  it('lists each item with its price, level and whether it can be bought', () => {
    const state = rich(2);
    const options = shopOptions(state);
    expect(options.find((o) => o.kind === 'stove')).toEqual({
      kind: 'stove',
      ...SHOP.stove,
      result: 'ok',
    });
    expect(options.find((o) => o.kind === 'oven')?.result).toBe('needsLevel');
  });
});
