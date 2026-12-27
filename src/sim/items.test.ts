import { describe, expect, it } from 'vitest';
import {
  moveItem,
  placeItem,
  STARTING_LAYOUT,
  turnCheck,
  turnItem,
  canFace,
  facingsOf,
} from './items';
import { createCustomer, customerChair } from './customers';
import { DOOR_TILE } from './grid';
import { isTileFree, itemAt } from './occupancy';
import { itemOfKind, seatZombie } from './testUtils';
import { createInitialState, type GameState } from './state';

function emptyState(): GameState {
  return { ...createInitialState(), items: [], nextItemId: 1, workers: [] };
}

describe('placing items', () => {
  it('places an item on a free tile with a new id', () => {
    const state = emptyState();
    const a = placeItem(state, 'stove', { col: 0, row: 0 });
    const b = placeItem(state, 'table', { col: 1, row: 0 });
    expect(a).toEqual({
      id: 1,
      kind: 'stove',
      tile: { col: 0, row: 0 },
      facing: 'rowPlus',
      set: 'grimy',
    });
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
      ...createCustomer({ id: 1, chairId: chair.id, order: 'brainBurger' }),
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
  it('turns a chair all the way round either way', () => {
    const state = createInitialState();
    const chair = itemOfKind(state, 'chair');
    expect(chair.facing).toBe('rowMinus'); // facing its table
    const clockwise = ['colPlus', 'rowPlus', 'colMinus', 'rowMinus'];
    for (const facing of clockwise) {
      expect(turnItem(state, chair.id, 'clockwise')).toBe(true);
      expect(chair.facing).toBe(facing);
    }
    expect(turnItem(state, chair.id, 'counterclockwise')).toBe(true);
    expect(chair.facing).toBe('colMinus');
  });

  it('turns other items only between their two front views', () => {
    const state = createInitialState();
    const table = itemOfKind(state, 'table');
    expect(table.facing).toBe('rowPlus');
    // From down-left, clockwise would show the back (up-left), which is not drawn.
    expect(turnCheck(state, table.id, 'clockwise').result).toBe('notDrawn');
    expect(turnItem(state, table.id, 'clockwise')).toBe(false);
    expect(table.facing).toBe('rowPlus');
    expect(turnCheck(state, table.id, 'counterclockwise')).toEqual({
      result: 'ok',
      item: table,
      facing: 'colPlus',
    });
    turnItem(state, table.id, 'counterclockwise');
    expect(turnCheck(state, table.id, 'counterclockwise').result).toBe('notDrawn');
    expect(turnItem(state, table.id, 'clockwise')).toBe(true);
    expect(table.facing).toBe('rowPlus');
  });

  it('knows which way each kind can face', () => {
    expect(facingsOf('chair')).toHaveLength(4);
    expect(facingsOf('stove')).toEqual(['colPlus', 'rowPlus']);
    expect(canFace('chair', 'rowMinus')).toBe(true);
    expect(canFace('stove', 'rowMinus')).toBe(false);
    expect(canFace('stove', 'sideways')).toBe(false);
  });

  it('does not turn a chair someone is sitting on', () => {
    const state = createInitialState();
    const zombie = seatZombie(state);
    const chair = customerChair(state, zombie)!;
    expect(turnCheck(state, chair.id, 'clockwise').result).toBe('inUse');
    expect(turnItem(state, chair.id, 'clockwise')).toBe(false);
    expect(chair.facing).toBe('rowMinus');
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
