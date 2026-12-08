import { describe, expect, it } from 'vitest';
import { moveItem, placeItem, STARTING_LAYOUT, turnCheck, turnItem } from './items';
import { createCustomer } from './customers';
import { DOOR_TILE } from './grid';
import { isTileFree, itemAt } from './occupancy';
import { createInitialState, type GameState } from './state';

function emptyState(): GameState {
  return { ...createInitialState(), items: [], nextItemId: 1, workers: [] };
}

describe('placing items', () => {
  it('places an item on a free tile with a new id', () => {
    const state = emptyState();
    const a = placeItem(state, 'stove', { col: 0, row: 0 });
    const b = placeItem(state, 'table', { col: 1, row: 0 });
    expect(a).toEqual({ id: 1, kind: 'stove', tile: { col: 0, row: 0 }, facing: 'rowPlus' });
    expect(b?.id).toBe(2);
    expect(itemAt(state, { col: 1, row: 0 })?.kind).toBe('table');
  });

  it('refuses an occupied tile', () => {
    const state = emptyState();
    placeItem(state, 'stove', { col: 0, row: 0 });
    expect(placeItem(state, 'table', { col: 0, row: 0 })).toBeNull();
    expect(state.items).toHaveLength(1);
  });

  it('refuses tiles off the floor', () => {
    const state = emptyState();
    expect(placeItem(state, 'stove', { col: 6, row: 0 })).toBeNull();
    expect(placeItem(state, 'stove', { col: -1, row: 2 })).toBeNull();
    expect(state.items).toHaveLength(0);
  });

  it('copies the tile so later changes to the argument do not move the item', () => {
    const state = emptyState();
    const tile = { col: 2, row: 2 };
    placeItem(state, 'chair', tile);
    tile.col = 5;
    expect(itemAt(state, { col: 2, row: 2 })?.kind).toBe('chair');
  });
});

describe('moving items', () => {
  it('moves an item to a free tile', () => {
    const state = emptyState();
    const item = placeItem(state, 'table', { col: 0, row: 0 })!;
    expect(moveItem(state, item.id, { col: 3, row: 3 })).toBe(true);
    expect(itemAt(state, { col: 0, row: 0 })).toBeUndefined();
    expect(itemAt(state, { col: 3, row: 3 })?.id).toBe(item.id);
  });

  it('allows "moving" onto its own tile', () => {
    const state = emptyState();
    const item = placeItem(state, 'table', { col: 1, row: 1 })!;
    expect(moveItem(state, item.id, { col: 1, row: 1 })).toBe(true);
  });

  it('refuses occupied tiles, off-floor tiles and unknown ids without changing anything', () => {
    const state = emptyState();
    const a = placeItem(state, 'table', { col: 0, row: 0 })!;
    placeItem(state, 'chair', { col: 1, row: 0 });
    const before = structuredClone(state);

    expect(moveItem(state, a.id, { col: 1, row: 0 })).toBe(false);
    expect(moveItem(state, a.id, { col: 9, row: 9 })).toBe(false);
    expect(moveItem(state, 999, { col: 2, row: 2 })).toBe(false);
    expect(state).toEqual(before);
  });

  it('refuses the tile a worker stands on', () => {
    const state = createInitialState();
    const worker = state.workers[0]!;
    const table = state.items.find((i) => i.kind === 'table')!;
    expect(moveItem(state, table.id, worker.pos)).toBe(false);
    expect(placeItem(state, 'chair', worker.pos)).toBeNull();
  });

  it('never puts furniture on the door tile', () => {
    const state = emptyState();
    expect(placeItem(state, 'table', DOOR_TILE)).toBeNull();
    const chair = placeItem(state, 'chair', { col: 0, row: 4 })!;
    expect(moveItem(state, chair.id, DOOR_TILE)).toBe(false);
  });

  it('will not move a chair someone is sitting on', () => {
    const state = emptyState();
    const chair = placeItem(state, 'chair', { col: 2, row: 2 })!;
    state.customers.push({
      ...createCustomer(1, chair.id, 'brainBites'),
      pos: { col: 2, row: 2 },
      stage: 'waiting',
    });
    expect(moveItem(state, chair.id, { col: 3, row: 3 })).toBe(false);
    expect(chair.tile).toEqual({ col: 2, row: 2 });
  });

  it('isTileFree ignores the item being moved', () => {
    const state = emptyState();
    const a = placeItem(state, 'table', { col: 0, row: 0 })!;
    expect(isTileFree(state, { col: 0, row: 0 })).toBe(false);
    expect(isTileFree(state, { col: 0, row: 0 }, a.id)).toBe(true);
  });
});

describe('turning items', () => {
  it('turns counterclockwise to down-right, and clockwise back to down-left', () => {
    const state = createInitialState();
    const chair = state.items.find((i) => i.kind === 'chair')!;
    expect(chair.facing).toBe('rowPlus');
    expect(turnItem(state, chair.id, 'counterclockwise')).toBe(true);
    expect(chair.facing).toBe('colPlus');
    expect(turnItem(state, chair.id, 'clockwise')).toBe(true);
    expect(chair.facing).toBe('rowPlus');
  });

  it('only turns toward a drawn facing', () => {
    const state = createInitialState();
    const chair = state.items.find((i) => i.kind === 'chair')!;
    // From down-left, clockwise would show the back (up-left), which is not drawn.
    expect(turnCheck(state, chair.id, 'clockwise').result).toBe('notDrawn');
    expect(turnItem(state, chair.id, 'clockwise')).toBe(false);
    expect(chair.facing).toBe('rowPlus');
    chair.facing = 'colPlus';
    expect(turnCheck(state, chair.id, 'counterclockwise').result).toBe('notDrawn');
    expect(turnCheck(state, chair.id, 'clockwise')).toEqual({
      result: 'ok',
      item: chair,
      facing: 'rowPlus',
    });
  });

  it('ignores unknown ids', () => {
    expect(turnCheck(createInitialState(), 999, 'clockwise').result).toBe('noItem');
    expect(turnItem(createInitialState(), 999, 'clockwise')).toBe(false);
  });
});

describe('starting layout', () => {
  it('places every starting item', () => {
    const state = createInitialState();
    expect(state.items.map((i) => i.kind)).toEqual(STARTING_LAYOUT.map((i) => i.kind));
    expect(state.items.map((i) => i.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('has 1 stove, 1 counter, 1 sink, 2 tables and 2 chairs', () => {
    const counts = createInitialState().items.reduce<Record<string, number>>((acc, i) => {
      acc[i.kind] = (acc[i.kind] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ stove: 1, counter: 1, sink: 1, table: 2, chair: 2 });
  });
});
