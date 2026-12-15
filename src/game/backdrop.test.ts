import { describe, expect, it } from 'vitest';
import { DOOR_TILE, isOnFloor } from '../sim/grid';
import { OUTSIDE_DOOR, STREET_ENDS } from '../sim/street';
import { walkerDepth } from './walkerView';
import {
  FAR_SIDEWALK_COL,
  GATE_ROW,
  GROUND_MARGIN,
  groundFrame,
  groundTiles,
  wallDepth,
  wallSegments,
} from './backdrop';

describe('the ground round the floor', () => {
  it('lays the street along the back-left: near sidewalk, two lanes, far sidewalk', () => {
    for (const row of [STREET_ENDS.ne.row - 5, 0, DOOR_TILE.row, STREET_ENDS.sw.row + 5]) {
      const at = (col: number): string => groundFrame({ col, row });
      expect(at(OUTSIDE_DOOR.col)).toBe('sidewalk-near-0');
      expect(at(OUTSIDE_DOOR.col - 1)).toBe('road-centre-0');
      expect(at(OUTSIDE_DOOR.col - 2)).toBe('road-0');
      expect(at(OUTSIDE_DOOR.col - 3)).toBe('sidewalk-far-0');
    }
  });

  it('is grass everywhere else, all sixteen kinds, mostly the flat ones', () => {
    const tiles = groundTiles(6).filter(
      (t) => (t.col < FAR_SIDEWALK_COL && t.row !== GATE_ROW) || t.col > OUTSIDE_DOOR.col,
    );
    const frames = tiles.map(groundFrame);
    expect(frames.every((f) => /^grass-(\d|1[0-5])$/.test(f))).toBe(true);
    expect(new Set(frames).size).toBe(16);
    const flat = frames.filter((f) => /^grass-([4-7]|1[2-5])$/.test(f)).length;
    expect(flat / frames.length).toBeGreaterThan(0.7);
  });

  it('covers a margin round the floor, leaving the floor itself to the floor tiles', () => {
    const tiles = groundTiles(6);
    expect(tiles.some((t) => isOnFloor(t, 6))).toBe(false);
    expect(tiles).toHaveLength((6 + 2 * GROUND_MARGIN) ** 2 - 36);
    expect(tiles).toContainEqual(STREET_ENDS.ne);
    expect(tiles).toContainEqual(STREET_ENDS.sw);
  });
});

describe('the back walls', () => {
  it('runs a shopfront down the back-left with the doorway at the door, wallpaper on the back-right', () => {
    const segments = wallSegments(6);
    const left = segments.slice(0, 6);
    const right = segments.slice(6);
    expect(left.every((s) => s.sprite === 'wall-left')).toBe(true);
    expect(right.every((s) => s.sprite === 'wall-right')).toBe(true);
    expect(left.map((s) => s.tile)).toEqual([0, 1, 2, 3, 4, 5].map((row) => ({ col: 0, row })));
    expect(left.map((s) => s.frame)).toEqual([
      'corner-0',
      'store-0',
      'store-0',
      'store-0',
      'store-0',
      'door-0',
    ]);
    expect(right.map((s) => s.tile)).toEqual([0, 1, 2, 3, 4, 5].map((col) => ({ col, row: 0 })));
    expect(right.map((s) => s.frame)).toEqual([
      'corner-0',
      'mid-0',
      'mid-0',
      'mid-0',
      'mid-0',
      'mid-0',
    ]);
  });

  it('grows with the floor', () => {
    expect(wallSegments(8)).toHaveLength(16);
  });

  it('draws in front of a zombie on the sidewalk behind it and behind one on its tile', () => {
    for (const row of [0, 2, DOOR_TILE.row]) {
      const tile = { col: 0, row };
      expect(wallDepth(tile)).toBeGreaterThan(walkerDepth({ col: OUTSIDE_DOOR.col, row }));
      expect(wallDepth(tile)).toBeLessThan(walkerDepth(tile));
    }
  });
});
