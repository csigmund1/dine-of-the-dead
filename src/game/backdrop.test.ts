import { describe, expect, it } from 'vitest';
import { DOOR_TILE, isOnFloor } from '../sim/grid';
import { OUTSIDE_DOOR, streetEnds } from '../sim/street';
import { walkerDepth } from './walkerView';
import {
  GROUND_MARGIN,
  FAR_SIDEWALK_COL,
  GATE_ROW,
  groundFrame,
  groundTiles,
  wallSegments,
} from './backdrop';

describe('the ground round the floor', () => {
  it('lays the street along the back-left: near sidewalk, two lanes, far sidewalk', () => {
    for (const row of [streetEnds(6).ne.row, 0, DOOR_TILE.row, streetEnds(6).sw.row]) {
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
    expect(tiles).toContainEqual(streetEnds(6).ne);
    expect(tiles).toContainEqual(streetEnds(6).sw);
  });
});

describe('the back walls', () => {
  it('runs a shopfront down the back-left with the doorway at the door, wallpaper on the back-right', () => {
    const segments = wallSegments(6);
    const left = segments.slice(0, 7);
    const right = segments.slice(7);
    expect(left.every((s) => s.sprite === 'wall-left')).toBe(true);
    expect(right.every((s) => s.sprite === 'wall-right')).toBe(true);
    expect(left.map((s) => s.tile)).toEqual([0, 1, 2, 3, 4, 5, 5].map((row) => ({ col: 0, row })));
    expect(left.map((s) => s.frame)).toEqual([
      'corner-0',
      'store-0',
      'store-0',
      'store-0',
      'store-0',
      'door-0',
      'door-front-0',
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
    expect(wallSegments(8)).toHaveLength(17);
  });

  // The widest floor, so the wall runs on past the door.
  const shopfront = wallSegments(10).filter((s) => s.sprite === 'wall-left');
  const depthOf = (frame: string) => shopfront.find((s) => s.frame === frame)!.depth;

  it('draws every segment in front of a zombie anywhere on the sidewalk', () => {
    const nearest = Math.min(...shopfront.map((s) => s.depth));
    for (let row = streetEnds(10).ne.row; row <= streetEnds(10).sw.row; row += 0.5)
      expect(walkerDepth({ col: OUTSIDE_DOOR.col, row })).toBeLessThan(nearest);
  });

  it('draws a segment behind a walker on its tile', () => {
    for (const { tile, depth } of shopfront) expect(depth).toBeLessThan(walkerDepth(tile));
  });

  it('lets a zombie through the doorway between its far jamb and its near one', () => {
    for (const col of [-0.95, -0.5, -0.05]) {
      const depth = walkerDepth({ col, row: DOOR_TILE.row });
      expect(depth).toBeLessThan(depthOf('door-front-0'));
      expect(depth).toBeGreaterThan(depthOf('door-0'));
      // Over the wall up the screen from the door, behind the wall down the screen from it.
      for (const s of shopfront.filter((w) => w.frame === 'store-0')) {
        if (s.tile.row < DOOR_TILE.row) expect(depth).toBeGreaterThan(s.depth);
        else expect(depth).toBeLessThan(s.depth);
      }
    }
  });
});
