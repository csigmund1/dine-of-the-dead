import { describe, expect, it } from 'vitest';
import { depthAt, FLOOR_DEPTH, floorBounds, TILE_H, TILE_W, tileToWorld, worldToTile } from './iso';

describe('isometric conversion', () => {
  it('places tile (0,0) at the origin and steps by half a tile', () => {
    expect(tileToWorld({ col: 0, row: 0 })).toEqual({ x: 0, y: 0 });
    expect(tileToWorld({ col: 1, row: 0 })).toEqual({ x: TILE_W / 2, y: TILE_H / 2 });
    expect(tileToWorld({ col: 0, row: 1 })).toEqual({ x: -TILE_W / 2, y: TILE_H / 2 });
  });

  it('round-trips every tile on a 10x10 floor', () => {
    for (let col = 0; col < 10; col++) {
      for (let row = 0; row < 10; row++) {
        expect(worldToTile(tileToWorld({ col, row }))).toEqual({ col, row });
      }
    }
  });

  it('maps points just inside a diamond’s corners to that tile', () => {
    const tile = { col: 3, row: 2 };
    const c = tileToWorld(tile);
    const e = 0.5;
    const insideCorners = [
      { x: c.x, y: c.y - TILE_H / 2 + e }, // top
      { x: c.x + TILE_W / 2 - e, y: c.y }, // right
      { x: c.x, y: c.y + TILE_H / 2 - e }, // bottom
      { x: c.x - TILE_W / 2 + e, y: c.y }, // left
    ];
    for (const p of insideCorners) expect(worldToTile(p)).toEqual(tile);
  });

  it('maps points just past a diamond’s edge to the neighbour', () => {
    const c = tileToWorld({ col: 3, row: 2 });
    // Just past the lower-right edge is the next column.
    expect(worldToTile({ x: c.x + TILE_W / 4 + 1, y: c.y + TILE_H / 4 + 1 })).toEqual({
      col: 4,
      row: 2,
    });
  });

  it('computes floor bounds that contain every tile corner', () => {
    const size = 6;
    const b = floorBounds(size);
    expect(b).toEqual({ x: -144, y: -12, width: 288, height: 144 });
    // Two tiles of margin: the box of the tiles from (-2,-2) to (size+1, size+1).
    const outer = floorBounds(size, 2);
    expect(outer).toEqual({ x: -240, y: -60, width: 480, height: 240 });
    expect(tileToWorld({ col: -2, row: -2 }).y - TILE_H / 2).toBe(outer.y);
    expect(tileToWorld({ col: -2, row: size + 1 }).x - TILE_W / 2).toBe(outer.x);
    for (const tile of [
      { col: 0, row: 0 },
      { col: size - 1, row: 0 },
      { col: 0, row: size - 1 },
      { col: size - 1, row: size - 1 },
    ]) {
      const p = tileToWorld(tile);
      expect(p.x - TILE_W / 2).toBeGreaterThanOrEqual(b.x);
      expect(p.x + TILE_W / 2).toBeLessThanOrEqual(b.x + b.width);
      expect(p.y - TILE_H / 2).toBeGreaterThanOrEqual(b.y);
      expect(p.y + TILE_H / 2).toBeLessThanOrEqual(b.y + b.height);
    }
  });
});

describe('depth sorting', () => {
  const depthOf = (col: number, row: number): number => depthAt(tileToWorld({ col, row }));

  it('draws tiles nearer the viewer (larger col + row) in front', () => {
    expect(depthOf(1, 1)).toBeGreaterThan(depthOf(1, 0));
    expect(depthOf(1, 1)).toBeGreaterThan(depthOf(0, 1));
    expect(depthOf(5, 5)).toBeGreaterThan(depthOf(4, 5));
  });

  it('gives side-by-side tiles (same col + row) equal depth; they never overlap', () => {
    expect(depthOf(2, 1)).toBe(depthOf(1, 2));
  });

  it('keeps the floor behind everything on a large floor', () => {
    expect(FLOOR_DEPTH).toBeLessThan(depthOf(0, 0) - 1000);
  });
});
