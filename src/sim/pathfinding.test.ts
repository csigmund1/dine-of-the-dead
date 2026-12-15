import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES, neighbor, sameTile, type Tile } from './grid';
import { newItem } from './items';
import { atTile, atWorkTile } from './occupancy';
import { createInitialState } from './state';
import { findPath, findPathFromAny } from './pathfinding';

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
  it('refuses to start off the floor, where its tile numbers would mix up tiles', () => {
    // (-1, 3) shares a number with (5, 2) on a 6×6 floor, and is beside (0, 3) through the wall.
    expect(findPath(6, { col: -1, row: 3 }, atTile({ col: 0, row: 3 }), open)).toBeNull();
  });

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

describe('work tile goals', () => {
  const item = (kind: 'stove' | 'table', col: number, row: number) =>
    newItem(createInitialState(), kind, { col, row }, 'rowPlus');

  it('a table: stops on the nearest tile next to it, never on it', () => {
    const table = item('table', 3, 0);
    const path = findPath(6, { col: 0, row: 0 }, atWorkTile(table), blocking(table.tile))!;
    expect(path.at(-1)).toEqual({ col: 2, row: 0 });
    expect(path).toHaveLength(2);
  });

  it('a stove: walks round to the tile in front of it, even when another side is nearer', () => {
    const stove = item('stove', 3, 0); // facing down-left: its front is (3,1)
    const path = findPath(6, { col: 0, row: 0 }, atWorkTile(stove), blocking(stove.tile))!;
    expect(path.at(-1)).toEqual({ col: 3, row: 1 });
    expect(atWorkTile(stove)({ col: 2, row: 0 })).toBe(false);
  });

  it('returns an empty path when already there', () => {
    expect(findPath(6, { col: 2, row: 0 }, atWorkTile(item('table', 3, 0)), open)).toEqual([]);
  });

  it('does not count diagonal tiles as beside', () => {
    expect(atWorkTile(item('table', 3, 3))({ col: 2, row: 2 })).toBe(false);
  });
});

describe('findPathFromAny', () => {
  it('starts from whichever start is nearest the goal, and includes it', () => {
    const starts = [
      { col: 0, row: 0 },
      { col: 4, row: 0 },
    ];
    expect(findPathFromAny(6, starts, atTile({ col: 5, row: 1 }), open)).toEqual([
      { col: 4, row: 0 },
      { col: 5, row: 0 },
      { col: 5, row: 1 },
    ]);
  });

  it('returns just the start when it is a goal, and null when nothing is reachable', () => {
    expect(findPathFromAny(6, [{ col: 2, row: 2 }], atTile({ col: 2, row: 2 }), open)).toEqual([
      { col: 2, row: 2 },
    ]);
    expect(findPathFromAny(6, [], atTile({ col: 2, row: 2 }), open)).toBeNull();
  });
});
