import { describe, expect, it } from 'vitest';
import { DOOR_TILE, STARTING_FLOOR_SIZE } from './grid';
import { atWorkTile, route } from './occupancy';
import { EXPANSIONS, SHOP, SHOP_KINDS } from './catalog';
import { FURNITURE_SETS, placeItem, type ItemKind } from './items';
import { buyCheck, buyItem, expandCheck, expandFloor, nextExpansion, shopOptions } from './shop';
import { createInitialState } from './state';
import { atLevel, rich, placeAnyway } from './testUtils';

describe('the shop', () => {
  it('sells every kind of item', () => {
    expect([...SHOP_KINDS].sort()).toEqual(
      (['chair', 'counter', 'sink', 'stove', 'table'] satisfies ItemKind[]).sort(),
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

  it('sells every set for the same price, and the grimy one unless asked', () => {
    const state = rich();
    for (const set of FURNITURE_SETS) {
      const { coins } = state;
      expect(buyItem(state, 'chair', set)).toMatchObject({ kind: 'chair', set });
      expect(coins - state.coins).toBe(SHOP.chair.price);
    }
    expect(buyItem(state, 'chair')).toMatchObject({ set: 'grimy' });
  });

  it('puts new items near the middle of the floor', () => {
    const state = rich();
    const item = buyItem(state, 'chair');
    if (typeof item === 'string') throw new Error(item);
    expect(item.tile).toEqual({ col: 3, row: 2 }); // (2,2) has the worker; ties: lowest row
  });

  it('items unlock with the level', () => {
    const state = rich(1);
    expect(buyCheck(state, 'stove').result).toBe('needsLevel');
    expect(buyItem(state, 'sink')).toBe('needsLevel');
    atLevel(state, SHOP.stove.level);
    expect(buyCheck(state, 'stove').result).toBe('ok');
    atLevel(state, SHOP.sink.level);
    expect(buyCheck(state, 'sink').result).toBe('ok');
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
      for (let col = 0; col < state.floorSize; col++) placeAnyway(state, 'chair', { col, row });
    }
    state.items = state.items.filter((i) => !(i.tile.col === 2 && i.tile.row === 2));
    // (2,2) is the only empty tile: an item there would leave no way in.
    const before = structuredClone(state);
    expect(buyItem(state, 'table')).toBe('noRoom');
    expect(state).toEqual(before);
  });

  it('fills the floor without ever boxing a new item in', () => {
    const state = rich(6);
    let bought = 0;
    for (let item = buyItem(state, 'counter'); typeof item !== 'string'; bought++) {
      expect(route(state, DOOR_TILE, atWorkTile(item))).not.toBeNull();
      item = buyItem(state, 'counter');
    }
    expect(bought).toBeGreaterThan(3); // each needs a clear tile in front, so fewer fit
  });

  it('refuses free tiles that cannot be walked to from the door', () => {
    const state = rich();
    state.workers = [];
    state.items = [];
    // Chairs around the door at (0,5) seal it off from the rest of the (empty) floor.
    placeItem(state, 'chair', { col: 0, row: 4 });
    placeItem(state, 'chair', { col: 1, row: 5 });
    expect(buyItem(state, 'table')).toBe('noRoom');
  });

  it('lists each item with its price, level and whether it can be bought', () => {
    const state = rich(2);
    const options = shopOptions(state);
    expect(options.find((o) => o.kind === 'stove')).toEqual({
      kind: 'stove',
      ...SHOP.stove,
      result: 'ok',
    });
    expect(options.find((o) => o.kind === 'sink')?.result).toBe('needsLevel');
  });
});

describe('expanding the floor', () => {
  it('adds a row and a column and keeps every item and worker where it was', () => {
    const state = rich(EXPANSIONS[0].level);
    const items = structuredClone(state.items);
    const workers = structuredClone(state.workers);
    expect(expandFloor(state)).toBe('ok');
    expect(state.floorSize).toBe(STARTING_FLOOR_SIZE + 1);
    expect(state.items).toEqual(items);
    expect(state.workers).toEqual(workers);
    expect(state.coins).toBe(10_000 - EXPANSIONS[0].price);
  });

  it('the new edge tiles can be used', () => {
    const state = rich(EXPANSIONS[0].level);
    const edge = { col: STARTING_FLOOR_SIZE, row: STARTING_FLOOR_SIZE };
    expect(placeItem(state, 'table', edge)).toBeNull();
    expandFloor(state);
    expect(placeItem(state, 'table', edge)).not.toBeNull();
  });

  it('each expansion needs its level and costs more than the last', () => {
    const state = rich(1);
    const before = structuredClone(state);
    expect(expandFloor(state)).toBe('needsLevel');
    expect(state).toEqual(before);
    for (const [i, expansion] of EXPANSIONS.entries()) {
      atLevel(state, expansion.level);
      expect(nextExpansion(state)).toBe(expansion);
      expect(expandFloor(state)).toBe('ok');
      if (i > 0) expect(expansion.price).toBeGreaterThan(EXPANSIONS[i - 1]!.price);
    }
    expect(expandCheck(state).result).toBe('maxSize');
    expect(nextExpansion(state)).toBeUndefined();
  });

  it('refuses without enough coins and changes nothing', () => {
    const state = atLevel(createInitialState(), EXPANSIONS[0].level);
    state.coins = EXPANSIONS[0].price - 1;
    const before = structuredClone(state);
    expect(expandFloor(state)).toBe('notEnoughCoins');
    expect(state).toEqual(before);
  });
});
