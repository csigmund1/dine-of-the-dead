import { DOOR_TILE, isOnFloor, neighbor, type Tile } from '../sim/grid';
import { OUTSIDE_DOOR, STREET_REACH } from '../sim/street';
import { depthAt, floorBounds, TILE_H, tileToWorld, type Point } from './iso';

/**
 * What surrounds the floor (docs/art-style.md, "Backdrop"): ground tiles out to GROUND_MARGIN
 * tiles past the floor, and the diner's two back walls. Pure: the scene draws what this lists.
 */

/** Packed sprites: ground tiles (anchor: the tile's centre) and the two walls' segments. */
export const GROUND_SPRITE = 'ground';
export const WALL_LEFT_SPRITE = 'wall-left';
export const WALL_RIGHT_SPRITE = 'wall-right';

/**
 * How many tiles of ground lie past the floor each way: as far as customers walk. The camera stays
 * on the ground (view.ts): 24 lets a phone held upright show the whole starting floor, at 1× zoom.
 */
export const GROUND_MARGIN = STREET_REACH;

/**
 * The street, by column: the near sidewalk outside the door (where customers walk), two lanes (the
 * one by the diner carries the dashed centre line on its far edge), and the far sidewalk.
 */
const STREET_FRAMES = ['sidewalk-near-0', 'road-centre-0', 'road-0', 'sidewalk-far-0'];

/** The far sidewalk's column: the graveyard fence stands on its back edge, the graves beyond. */
export const FAR_SIDEWALK_COL = OUTSIDE_DOOR.col - (STREET_FRAMES.length - 1);

/** The cemetery gate faces the door across the road; a dirt path runs from it into the graveyard. */
export const GATE_ROW = DOOR_TILE.row;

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

/** The ground frame for a tile off the floor: the street's columns, the path, grass elsewhere. */
export function groundFrame(tile: Tile): string {
  const street = STREET_FRAMES[OUTSIDE_DOOR.col - tile.col];
  if (street) return street;
  if (tile.row === GATE_ROW && tile.col < FAR_SIDEWALK_COL) return 'dirt-0';
  const h = tileHash(tile);
  const set = GRASS_SETS.find(({ upTo }) => h % 100 < upTo) ?? GRASS_SETS[3];
  return `grass-${set.first + ((h >>> 16) % 4)}`;
}

/** The ground's rows round a floor of this size, and its columns: the ground is square. */
export const groundRange = (floorSize: number): number[] =>
  Array.from({ length: floorSize + 2 * GROUND_MARGIN }, (_, i) => i - GROUND_MARGIN);

/** The ground the camera may show: one tile in from its edge, which is a jagged line of tiles. */
export const groundBounds = (floorSize: number) => floorBounds(floorSize, GROUND_MARGIN - 1);

/** Every tile of ground round a floor of this size (the floor itself is drawn over it). */
export function groundTiles(floorSize: number): Tile[] {
  const range = groundRange(floorSize);
  return range
    .flatMap((row) => range.map((col) => ({ col, row })))
    .filter((tile) => !isOnFloor(tile, floorSize));
}

/** Something that stands still in the backdrop: a wall segment, a fence, a tree, a grave. */
export interface Prop {
  sprite: string;
  frame: string;
  /** The tile it stands on (a wall or fence: on its back edge). */
  tile: Tile;
  /** Where the frame's anchor goes, in world px. */
  foot: Point;
  depth: number;
}

/** A prop standing in the middle of a tile. */
export function standing(sprite: string, frame: string, tile: Tile): Prop {
  const foot = tileToWorld(tile);
  return { sprite, frame, tile, foot, depth: depthAt(foot) };
}

/** A wall or fence along a tile's back edge. Its art is anchored at the tile's centre. */
export const onBackEdge = (sprite: string, frame: string, tile: Tile): Prop => ({
  ...standing(sprite, frame, tile),
  depth: wallDepth(tile),
});

/**
 * The back walls: along the floor's back-left edge (col 0) a shopfront, its doorway at the door,
 * and along the back-right edge (row 0) solid wallpaper. The two `corner` segments meet at the
 * back corner; the others leave out their up-right end, where the next segment carries on.
 */
export function wallSegments(floorSize: number): Prop[] {
  const along = Array.from({ length: floorSize }, (_, i) => i);
  const left = (row: number): Prop[] => {
    const segment = (frame: string) => onBackEdge(WALL_LEFT_SPRITE, frame, { col: 0, row });
    if (row !== DOOR_TILE.row) return [segment(row === 0 ? 'corner-0' : 'store-0')];
    // Two layers, for whoever comes through the doorway to pass between (see walkerDepth): the
    // whole segment as far back as the next one along, then its near jamb and lintel again.
    const farJamb = wallDepth(neighbor(DOOR_TILE, 'rowMinus'));
    return [{ ...segment('door-0'), depth: farJamb }, segment('door-front-0')];
  };
  return [
    ...along.flatMap(left),
    ...along.map((col) =>
      onBackEdge(WALL_RIGHT_SPRITE, col === 0 ? 'corner-0' : 'mid-0', { col, row: 0 }),
    ),
  ];
}

/**
 * The draw order of a wall (or fence) standing on a tile's back edge, from its foot point like
 * anything standing: the middle of that edge (back-left and back-right edges meet the same y).
 * So it is behind anything on its tile. Walkers on the sidewalk and in the doorway have depths of
 * their own to fit it (walkerDepth).
 */
export function wallDepth(tile: Tile): number {
  const centre = tileToWorld(tile);
  return depthAt({ x: centre.x, y: centre.y - TILE_H / 4 });
}
