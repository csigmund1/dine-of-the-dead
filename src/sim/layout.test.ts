import { describe, expect, it } from 'vitest';
import { moveItem, placeItem, turnCheck } from './items';
import { canPlaceAt, type Placement } from './layout';
import { itemAt } from './occupancy';
import { createInitialState } from './state';
import { createCustomer } from './customers';
import { firstWorker, itemOfKind, placeAnyway } from './testUtils';

// Starting layout: stove (1,0), counter (3,0), sink (5,0), tables (1,3) and (4,3), chairs (1,4)
// and (4,4); the door is at (0,5) and the worker starts at (2,2). Everything faces down-left
// (+row) except the chairs, so the stove is used from (1,1), the counter (3,1), the sink (5,1).

const chairAt = (col: number, row: number): Placement => ({
  kind: 'chair',
  tile: { col, row },
  facing: 'rowPlus',
});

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
    placeItem(state, 'table', { col: 4, row: 1 });
    // (5,2) is free, but an item there would seal off both itself and the sink's front at (5,1).
    expect(canPlaceAt(state, chairAt(5, 2))).toBe(false);
    expect(placeItem(state, 'chair', { col: 5, row: 2 })).toBeNull();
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
    expect(canPlaceAt(state, chairAt(5, 4))).toBe(false);
  });
  it('ignores zombies out on the sidewalk: they are outside already', () => {
    const state = createInitialState();
    const chair = itemOfKind(state, 'chair');
    // Walking past outside the back-left wall, beside (0,2).
    state.customers.push(
      createCustomer({ id: 1, chairId: chair.id, order: 'brainBurger', pos: { col: -1, row: 2 } }),
    );
    expect(canPlaceAt(state, chairAt(0, 2))).toBe(true);
  });
});

describe('the fronts of stoves, counters and sinks', () => {
  it('refuses anything on the tile in front of one', () => {
    const state = createInitialState();
    expect(placeItem(state, 'chair', { col: 1, row: 1 })).toBeNull(); // the stove's front
    const chair = itemOfKind(state, 'chair');
    expect(moveItem(state, chair.id, { col: 3, row: 1 })).toBe(false); // the counter's front
    expect(moveItem(state, chair.id, { col: 2, row: 1 })).toBe(true); // a stove's side is fine
  });

  it('refuses one whose front would be off the floor or blocked', () => {
    const state = createInitialState();
    expect(placeItem(state, 'stove', { col: 2, row: 5 })).toBeNull(); // front (2,6): off the floor
    expect(placeItem(state, 'stove', { col: 4, row: 2 })).toBeNull(); // front (4,3): a table
    expect(placeItem(state, 'stove', { col: 4, row: 2 }, 'colPlus')).not.toBeNull(); // (5,2)
    const counter = itemOfKind(state, 'counter');
    expect(moveItem(state, counter.id, { col: 1, row: 2 })).toBe(false); // front (1,3): a table
  });

  it('refuses a turn that would face one into furniture', () => {
    const state = createInitialState();
    const counter = itemOfKind(state, 'counter'); // (3,0), facing down-left
    placeItem(state, 'chair', { col: 4, row: 0 });
    expect(turnCheck(state, counter.id, 'counterclockwise').result).toBe('cutOff');
  });

  it('still lets a table be used from any side', () => {
    const state = createInitialState();
    expect(placeItem(state, 'chair', { col: 1, row: 2 })).not.toBeNull(); // the table's back
  });
});
