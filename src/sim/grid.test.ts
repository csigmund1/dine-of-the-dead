import { describe, expect, it } from 'vitest';
import { isOnFloor } from './grid';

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
