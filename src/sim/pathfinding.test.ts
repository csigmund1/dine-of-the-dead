import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES, neighbor, sameTile, type Tile } from './grid';
import { atTile, besideTile } from './occupancy';
import { findPath } from './pathfinding';

const open = (): boolean => true;
const blocking =
  (...blocked: Tile[]) =>
  (t: Tile): boolean =>
    !blocked.some((b) => sameTile(b, t));

function isConnected(start: Tile, path: Tile[]): boolean {
  let prev = start;
  for (const t of path) {
    if (!DIRECTION_NAMES.some((d) => sameTile(neighbor(prev, d), t))) return false;
    prev = t;
  }
  return true;
}

describe('findPath', () => {
  it('returns an empty path when already at the goal', () => {
    expect(findPath(6, { col: 2, row: 2 }, atTile({ col: 2, row: 2 }), open)).toEqual([]);
  });

  it('walks a straight line', () => {
    expect(findPath(6, { col: 0, row: 0 }, atTile({ col: 3, row: 0 }), open)).toEqual([
      { col: 1, row: 0 },
      { col: 2, row: 0 },
      { col: 3, row: 0 },
    ]);
  });

  it('finds a shortest path (Manhattan length on an open floor)', () => {
    const path = findPath(6, { col: 0, row: 0 }, atTile({ col: 4, row: 5 }), open)!;
    expect(path).toHaveLength(9);
    expect(isConnected({ col: 0, row: 0 }, path)).toBe(true);
    expect(path.at(-1)).toEqual({ col: 4, row: 5 });
  });

  it('goes around obstacles', () => {
    // A wall across col 2, open only at row 5.
    const wall = [0, 1, 2, 3, 4].map((row) => ({ col: 2, row }));
    const path = findPath(6, { col: 0, row: 0 }, atTile({ col: 4, row: 0 }), blocking(...wall))!;
    expect(path).not.toBeNull();
    expect(isConnected({ col: 0, row: 0 }, path)).toBe(true);
    expect(path.some((t) => wall.some((w) => sameTile(w, t)))).toBe(false);
    expect(path).toContainEqual({ col: 2, row: 5 });
  });

  it('returns null when the goal is walled off', () => {
    const wall = [0, 1, 2, 3, 4, 5].map((row) => ({ col: 2, row }));
    expect(
      findPath(6, { col: 0, row: 0 }, atTile({ col: 4, row: 0 }), blocking(...wall)),
    ).toBeNull();
  });

  it('returns null when the goal itself is blocked or off the floor', () => {
    const goal = { col: 3, row: 3 };
    expect(findPath(6, { col: 0, row: 0 }, atTile(goal), blocking(goal))).toBeNull();
    expect(findPath(6, { col: 0, row: 0 }, atTile({ col: 6, row: 0 }), open)).toBeNull();
  });

  it('is deterministic', () => {
    const a = findPath(6, { col: 0, row: 0 }, atTile({ col: 5, row: 5 }), open);
    const b = findPath(6, { col: 0, row: 0 }, atTile({ col: 5, row: 5 }), open);
    expect(a).toEqual(b);
  });
});

describe('besideTile goals', () => {
  it('stops on the nearest tile next to the target, never on it', () => {
    const stove = { col: 3, row: 0 };
    const path = findPath(6, { col: 0, row: 0 }, besideTile(stove), blocking(stove))!;
    expect(path.at(-1)).toEqual({ col: 2, row: 0 });
    expect(path).toHaveLength(2);
  });

  it('returns an empty path when already beside the target', () => {
    expect(findPath(6, { col: 2, row: 0 }, besideTile({ col: 3, row: 0 }), open)).toEqual([]);
  });

  it('does not count diagonal tiles as beside', () => {
    expect(besideTile({ col: 3, row: 3 })({ col: 2, row: 2 })).toBe(false);
  });
});
