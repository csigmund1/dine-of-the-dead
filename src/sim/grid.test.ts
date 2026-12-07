import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES, isOnFloor, nearestTile, neighbor, tileDistance } from './grid';

describe('isOnFloor', () => {
  it.each([
    [{ col: 0, row: 0 }, true],
    [{ col: 5, row: 5 }, true],
    [{ col: 6, row: 0 }, false],
    [{ col: 0, row: -1 }, false],
    [{ col: 1.5, row: 1 }, false],
  ])('%o on a 6x6 floor → %s', (tile, expected) => {
    expect(isOnFloor(tile, 6)).toBe(expected);
  });
});

describe('neighbor', () => {
  it('steps one tile in each direction', () => {
    const t = { col: 2, row: 3 };
    expect(neighbor(t, 'colPlus')).toEqual({ col: 3, row: 3 });
    expect(neighbor(t, 'colMinus')).toEqual({ col: 1, row: 3 });
    expect(neighbor(t, 'rowPlus')).toEqual({ col: 2, row: 4 });
    expect(neighbor(t, 'rowMinus')).toEqual({ col: 2, row: 2 });
  });

  it('lists all four directions', () => {
    expect(DIRECTION_NAMES).toHaveLength(4);
  });
});

describe('nearestTile', () => {
  it('rounds a fractional position to the nearest tile', () => {
    expect(nearestTile({ col: 1.4, row: 2.6 })).toEqual({ col: 1, row: 3 });
  });
});

describe('tileDistance', () => {
  it('counts steps along the grid axes', () => {
    expect(tileDistance({ col: 1, row: 1 }, { col: 3, row: 0 })).toBe(3);
    expect(tileDistance({ col: 1.5, row: 2 }, { col: 1, row: 2 })).toBe(0.5);
  });
});
