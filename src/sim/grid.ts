/** A tile position on the restaurant floor. col grows to the screen's lower right, row to its lower left. */
export interface Tile {
  col: number;
  row: number;
}

export const STARTING_FLOOR_SIZE = 6;

/**
 * Where customers come in and go out, on the back-left wall. Floor expansion adds rows and
 * columns at the far edges, so this tile stays on the wall. Furniture can never go here.
 */
export const DOOR_TILE: Tile = { col: 0, row: 5 };

export function isOnFloor(tile: Tile, floorSize: number): boolean {
  return (
    Number.isInteger(tile.col) &&
    Number.isInteger(tile.row) &&
    tile.col >= 0 &&
    tile.row >= 0 &&
    tile.col < floorSize &&
    tile.row < floorSize
  );
}

/** The four directions to a neighbouring tile. On screen, +col is down-right and +row is down-left. */
export const DIRECTIONS = {
  colPlus: { col: 1, row: 0 },
  colMinus: { col: -1, row: 0 },
  rowPlus: { col: 0, row: 1 },
  rowMinus: { col: 0, row: -1 },
} as const satisfies Record<string, Tile>;

export type Direction = keyof typeof DIRECTIONS;

export const DIRECTION_NAMES = Object.keys(DIRECTIONS) as Direction[];

/**
 * The four directions in clockwise order as seen from above (and on screen): down-right,
 * down-left, up-left, up-right.
 */
const CLOCKWISE: readonly Direction[] = ['colPlus', 'rowPlus', 'colMinus', 'rowMinus'];

export type TurnWay = 'clockwise' | 'counterclockwise';

/** The direction a quarter turn one way from `dir`. */
export function turned(dir: Direction, way: TurnWay): Direction {
  const step = way === 'clockwise' ? 1 : CLOCKWISE.length - 1;
  return CLOCKWISE[(CLOCKWISE.indexOf(dir) + step) % CLOCKWISE.length] ?? dir;
}

export function neighbor(tile: Tile, dir: Direction): Tile {
  const d = DIRECTIONS[dir];
  return { col: tile.col + d.col, row: tile.row + d.row };
}

/** The neighbouring tiles that are on the floor, in DIRECTION_NAMES order. */
export function neighborsOnFloor(tile: Tile, floorSize: number): Tile[] {
  return DIRECTION_NAMES.map((d) => neighbor(tile, d)).filter((t) => isOnFloor(t, floorSize));
}

export function sameTile(a: Tile, b: Tile): boolean {
  return a.col === b.col && a.row === b.row;
}

/** Steps between two points along the grid axes (Manhattan distance, in tiles). */
export function tileDistance(a: Tile, b: Tile): number {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

/** The tile whose centre is nearest a (possibly fractional) tile position. */
export function nearestTile(pos: Tile): Tile {
  return { col: Math.round(pos.col), row: Math.round(pos.row) };
}
