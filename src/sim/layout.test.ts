import { describe, expect, it } from 'vitest';
import { moveItem, placeItem } from './items';
import { canPlaceAt } from './layout';
import { itemAt } from './occupancy';
import { createInitialState } from './state';
import { firstWorker, itemOfKind, placeAnyway } from './testUtils';

// Starting layout: stove (1,0), counter (3,0), sink (5,0), tables (1,3) and (4,3), chairs (1,4)
// and (4,4); the door is at (0,5) and the worker starts at (2,2).

describe('cutting things off', () => {
  it('refuses a move that leaves an item with no way to walk up to it', () => {
    const state = createInitialState();
    placeItem(state, 'counter', { col: 4, row: 0 }); // the sink in the corner has one side left
    const chair = itemAt(state, { col: 4, row: 4 })!;
    expect(moveItem(state, chair.id, { col: 5, row: 1 })).toBe(false);
    expect(chair.tile).toEqual({ col: 4, row: 4 });
    expect(moveItem(state, chair.id, { col: 5, row: 2 })).toBe(true); // nothing is cut off there
  });

  it('refuses a move that walls a worker in', () => {
    const state = createInitialState();
    firstWorker(state).pos = { col: 0, row: 0 }; // the stove at (1,0) is beside it
    const chair = itemOfKind(state, 'chair');
    expect(moveItem(state, chair.id, { col: 0, row: 1 })).toBe(false);
  });

  it('refuses a new item that would box itself in', () => {
    const state = createInitialState();
    placeItem(state, 'counter', { col: 4, row: 0 });
    // (5,1) is free, but an item there would seal off both itself and the sink.
    expect(canPlaceAt(state, { col: 5, row: 1 })).toBe(false);
    expect(placeItem(state, 'chair', { col: 5, row: 1 })).toBeNull();
    expect(placeItem(state, 'chair', { col: 3, row: 3 })).not.toBeNull();
  });

  it('still allows moves in a layout that is already cut off, so it can be fixed', () => {
    const state = createInitialState();
    const counter = placeItem(state, 'counter', { col: 4, row: 0 })!;
    placeAnyway(state, 'counter', { col: 5, row: 1 }); // the sink is already cut off
    const chair = itemOfKind(state, 'chair');
    expect(moveItem(state, chair.id, { col: 2, row: 4 })).toBe(true);
    expect(moveItem(state, counter.id, { col: 3, row: 3 })).toBe(true); // frees the sink
  });

  it('does not count tiles off the floor as a way in', () => {
    const state = createInitialState();
    state.workers = [];
    state.items = [];
    // Chairs around the door at (0,5) seal it off. (6,4), off the floor, must not count as next
    // to the door just because it would share a number with it.
    placeAnyway(state, 'chair', { col: 0, row: 4 });
    placeAnyway(state, 'chair', { col: 1, row: 5 });
    expect(canPlaceAt(state, { col: 5, row: 4 })).toBe(false);
  });
});
