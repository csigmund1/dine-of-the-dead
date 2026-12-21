import type { Tile } from '../sim/grid';

/** Floor tile size in pixels at 1x: 2:1 pixel isometric, at the 48 px art scale. */
export const TILE_W = 48;
export const TILE_H = 24;

export interface Point {
  x: number;
  y: number;
}

/** World-pixel position of a tile's centre. Tile (0,0) is centred on the origin. */
export function tileToWorld(tile: Tile): Point {
  return {
    x: ((tile.col - tile.row) * TILE_W) / 2,
    y: ((tile.col + tile.row) * TILE_H) / 2,
  };
}

/**
 * The tile whose diamond contains a world-pixel point. Tiles extend past the floor;
 * check the result with isOnFloor.
 */
export function worldToTile(point: Point): Tile {
  const u = point.x / (TILE_W / 2);
  const v = point.y / (TILE_H / 2);
  return { col: Math.round((v + u) / 2), row: Math.round((v - u) / 2) };
}

/**
 * World-pixel bounding box of a square floor of the given size, or of the square of tiles reaching
 * `margin` tiles past it on every side.
 */
export function floorBounds(
  floorSize: number,
  margin = 0,
): { x: number; y: number; width: number; height: number } {
  const tiles = floorSize + 2 * margin;
  const width = tiles * TILE_W;
  const height = tiles * TILE_H;
  return { x: -width / 2, y: -(margin + 0.5) * TILE_H, width, height };
}

/**
 * Draw order for anything standing on the floor: things lower on screen are nearer the viewer
 * and must draw in front. Uses the world y of the object's foot point.
 */
export function depthAt(point: Point): number {
  return point.y;
}

/**
 * What is added to depthAt for the things on one tile, back to front: its item (0), whoever is on
 * it, then what stands on the item or is the item's nearer part (a chair's backrest).
 */
export const ON_TILE = { walker: 0.25, itemFront: 0.5 } as const;

/** Depth for floor-level things (tiles, selection markers), always behind standing objects. */
export const FLOOR_DEPTH = -1_000_000;
/** Depth for effects in the world that nothing may hide. */
export const FRONT_DEPTH = 1_000_000;
