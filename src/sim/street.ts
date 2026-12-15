import { DOOR_TILE, neighbor, sameTile, type Tile } from './grid';
import { atTile, route } from './occupancy';
import type { GameState } from './state';

/**
 * The street outside the door. The diner's back-left wall faces a street running from the screen's
 * NE corner to its SW corner; customers walk along its near sidewalk (the line of tiles just past
 * the back-left wall, col -1) to the door and away again. Floor expansion grows the floor away from
 * the street, so none of this ever moves.
 */

/** The sidewalk tile just outside the door. */
export const OUTSIDE_DOOR: Tile = neighbor(DOOR_TILE, 'colMinus');

/** How many tiles the sidewalk runs past the door each way before it leaves the scene. */
export const SIDEWALK_REACH = 8;

/** Where customers come from and go to: the sidewalk's NE end (up the screen) and SW end. */
export const STREET_ENDS = {
  ne: { col: OUTSIDE_DOOR.col, row: OUTSIDE_DOOR.row - SIDEWALK_REACH },
  sw: { col: OUTSIDE_DOOR.col, row: OUTSIDE_DOOR.row + SIDEWALK_REACH },
} as const satisfies Record<string, Tile>;

export type StreetEnd = keyof typeof STREET_ENDS;

/** Whether a tile is on the near sidewalk, ends included. */
export function isSidewalk(tile: Tile): boolean {
  return (
    tile.col === OUTSIDE_DOOR.col &&
    Number.isInteger(tile.row) &&
    tile.row >= STREET_ENDS.ne.row &&
    tile.row <= STREET_ENDS.sw.row
  );
}

/** Whether a tile is one of the sidewalk's two ends. */
export function isStreetEnd(tile: Tile): boolean {
  return Object.values(STREET_ENDS).some((end) => sameTile(end, tile));
}

/**
 * The tiles to walk along the sidewalk from `from` to `to` (both on it): `from` left out, `to`
 * included, as findPath returns them. Empty if they are the same tile.
 */
export function sidewalkPath(from: Tile, to: Tile): Tile[] {
  const step = Math.sign(to.row - from.row);
  const path: Tile[] = [];
  for (let row = from.row + step; step !== 0 && row !== to.row + step; row += step) {
    path.push({ col: OUTSIDE_DOOR.col, row });
  }
  return path;
}

/**
 * Shortest walkable route from `from` to the tile `to`, either of which may be on the sidewalk:
 * anyone crossing between the sidewalk and the floor goes through the door, never the wall (the
 * floor search itself never leaves the floor). `seat` is as for `route`. Null if there is none.
 */
export function streetRoute(state: GameState, from: Tile, to: Tile, seat?: Tile): Tile[] | null {
  const outside = isSidewalk(from);
  if (outside && isSidewalk(to)) return sidewalkPath(from, to);
  if (outside) {
    const inside = route(state, DOOR_TILE, atTile(to), seat);
    return inside && [...sidewalkPath(from, OUTSIDE_DOOR), DOOR_TILE, ...inside];
  }
  if (!isSidewalk(to)) return route(state, from, atTile(to), seat);
  const toDoor = route(state, from, atTile(DOOR_TILE), seat);
  return toDoor && [...toDoor, OUTSIDE_DOOR, ...sidewalkPath(OUTSIDE_DOOR, to)];
}
