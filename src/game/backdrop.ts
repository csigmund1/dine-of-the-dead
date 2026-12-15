import { DOOR_TILE, isOnFloor, type Tile } from '../sim/grid';
import { OUTSIDE_DOOR } from '../sim/street';
import { depthAt, TILE_H, tileToWorld } from './iso';

/**
 * What surrounds the floor (docs/art-style.md, "Backdrop"): ground tiles out to GROUND_MARGIN
 * tiles past the floor, and the diner's two back walls. Pure: the scene draws what this lists.
 */

/** Packed sprites: ground tiles (anchor: the tile's centre) and the two walls' segments. */
export const GROUND_SPRITE = 'ground';
export const WALL_LEFT_SPRITE = 'wall-left';
export const WALL_RIGHT_SPRITE = 'wall-right';

/** How many tiles of ground lie past the floor each way: plenty to pan round at the widest zoom. */
export const GROUND_MARGIN = 18;

/**
 * The street, by column (drawn the whole length of the ground; customers walk only the near
 * sidewalk's stretch between STREET_ENDS): the near sidewalk outside the door, two lanes (the one by the diner
 * carries the dashed centre line on its far edge), and the far sidewalk.
 */
const STREET_FRAMES = ['sidewalk-near-0', 'road-centre-0', 'road-0', 'sidewalk-far-0'];

/**
 * The PixelLab grass tiles (`grass-0`..`grass-15`), in four sets of four: tall clumps (0–3), sparse
 * tufts (4–7), dark patches (8–11) and dead blades (12–15). Tufts and dead blades share one flat
 * base and make most of the lawn; patches and clumps come in now and then. A set is picked by a
 * roll below 100 under its `upTo` (8% clumps, 10% patches, 41% each of the flat kinds).
 */
const GRASS_SETS = [
  { first: 0, upTo: 8 },
  { first: 8, upTo: 18 },
  { first: 4, upTo: 59 },
  { first: 12, upTo: 100 },
] as const;

/** A fixed, well-mixed number for a tile, so the same tile always gets the same grass. */
function tileHash(t: Tile): number {
  const h = Math.imul(t.col, 0x9e3779b1) ^ Math.imul(t.row, 0x85ebca6b);
  return Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
}

/** The ground frame for a tile off the floor: the street's columns, grass everywhere else. */
export function groundFrame(tile: Tile): string {
  const street = STREET_FRAMES[OUTSIDE_DOOR.col - tile.col];
  if (street) return street;
  const h = tileHash(tile);
  const set = GRASS_SETS.find(({ upTo }) => h % 100 < upTo) ?? GRASS_SETS[3];
  return `grass-${set.first + ((h >>> 16) % 4)}`;
}

/** Every tile of ground round a floor of this size (the floor itself is drawn over it). */
export function groundTiles(floorSize: number): Tile[] {
  const tiles: Tile[] = [];
  for (let row = -GROUND_MARGIN; row < floorSize + GROUND_MARGIN; row++) {
    for (let col = -GROUND_MARGIN; col < floorSize + GROUND_MARGIN; col++) {
      if (!isOnFloor({ col, row }, floorSize)) tiles.push({ col, row });
    }
  }
  return tiles;
}

export interface WallSegment {
  /** The floor tile whose back edge the segment stands on; the sprites are anchored at its centre. */
  tile: Tile;
  sprite: typeof WALL_LEFT_SPRITE | typeof WALL_RIGHT_SPRITE;
  frame: string;
}

/**
 * The back walls: along the floor's back-left edge (col 0) a shopfront, its doorway at the door,
 * and along the back-right edge (row 0) solid wallpaper. The two `corner` segments meet at the
 * back corner; the others leave out their up-right end, where the next segment carries on.
 */
export function wallSegments(floorSize: number): WallSegment[] {
  const along = Array.from({ length: floorSize }, (_, i) => i);
  const leftFrame = (row: number): string =>
    row === DOOR_TILE.row ? 'door-0' : row === 0 ? 'corner-0' : 'store-0';
  return [
    ...along.map((row): WallSegment => ({
      tile: { col: 0, row },
      sprite: WALL_LEFT_SPRITE,
      frame: leftFrame(row),
    })),
    ...along.map((col): WallSegment => ({
      tile: { col, row: 0 },
      sprite: WALL_RIGHT_SPRITE,
      frame: col === 0 ? 'corner-0' : 'mid-0',
    })),
  ];
}

/**
 * A wall segment's draw order, from its foot point like anything standing: the middle of the
 * tile's back edge (back-left and back-right edges meet the same y). So it is behind anything on
 * its tile and in front of anything behind the wall (a zombie on the sidewalk shows only through
 * the windows and the doorway).
 */
export function wallDepth(tile: Tile): number {
  const centre = tileToWorld(tile);
  return depthAt({ x: centre.x, y: centre.y - TILE_H / 4 });
}
