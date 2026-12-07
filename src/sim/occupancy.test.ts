import { describe, expect, it } from 'vitest';
import { expandFloor } from './shop';
import { atTile, canEnter, route } from './occupancy';
import { createInitialState } from './state';
import { placeAnyway, rich, stoveOf } from './testUtils';

describe('route searches (cached grid of furniture)', () => {
  const from = { col: 0, row: 0 };

  it('follow the layout as it changes: items placed, moved and removed', () => {
    const state = createInitialState();
    const stove = stoveOf(state); // at 1,0
    expect(route(state, from, atTile({ col: 2, row: 0 }))?.length).toBe(4); // around the stove

    stove.tile = { col: 1, row: 1 };
    expect(route(state, from, atTile({ col: 2, row: 0 }))).toEqual([
      { col: 1, row: 0 },
      { col: 2, row: 0 },
    ]);
    expect(canEnter(state, { col: 1, row: 1 })).toBe(false);
    expect(canEnter(state, { col: 1, row: 0 })).toBe(true);

    const wall = placeAnyway(state, 'counter', { col: 1, row: 0 });
    expect(canEnter(state, { col: 1, row: 0 })).toBe(false);
    state.items = state.items.filter((i) => i !== wall);
    expect(canEnter(state, { col: 1, row: 0 })).toBe(true);
  });

  it('follow the floor as it grows, and let a customer onto its own chair', () => {
    const state = rich(3);
    const corner = { col: 6, row: 6 };
    expect(route(state, from, atTile(corner))).toBeNull();
    expandFloor(state);
    expect(route(state, from, atTile(corner))?.at(-1)).toEqual(corner);

    const chair = state.items.find((i) => i.kind === 'chair')!;
    expect(canEnter(state, chair.tile)).toBe(false);
    expect(canEnter(state, chair.tile, chair.tile)).toBe(true);
  });

  it('keep a separate grid for each game', () => {
    const a = createInitialState();
    const b = createInitialState();
    stoveOf(b).tile = { col: 2, row: 2 };
    expect(canEnter(a, { col: 1, row: 0 })).toBe(false);
    expect(canEnter(b, { col: 1, row: 0 })).toBe(true);
    expect(canEnter(a, { col: 2, row: 2 })).toBe(true);
  });
});
