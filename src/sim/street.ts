import { DOOR_TILE, neighbor, type Tile } from './grid';
import { atTile, route } from './occupancy';
import type { GameState } from './state';

/**
 * The street outside the door. The diner's back-left wall faces a street running from the screen's
 * NE corner to its SW corner; customers walk along its near sidewalk (the line of tiles just past
 * the back-left wall, col -1) to the door and away again. Floor expansion grows the floor away from
 * the street, so only the sidewalk's SW end ever moves.
 */

/** The sidewalk tile just outside the door. */
export const OUTSIDE_DOOR: Tile = neighbor(DOOR_TILE, 'colMinus');

/**
 * How many tiles the sidewalk runs past the floor each way, to the edge of the game world (the
 * ground is drawn this far). Customers walk all of it, their seat and dish already claimed, so a
 * longer street means fewer customers per chair.
 */
export const STREET_REACH = 24;

/** The sidewalk's NE end (up the screen) and SW end. */
export type StreetEnd = 'ne' | 'sw';

/**
 * Where customers come from and go to: the sidewalk's last tiles, at the edge of the game world.
 * The SW end moves out as the floor grows.
 */
export const streetEnds = (floorSize: number): Record<StreetEnd, Tile> => ({
  ne: { col: OUTSIDE_DOOR.col, row: -STREET_REACH },
  sw: { col: OUTSIDE_DOOR.col, row: floorSize + STREET_REACH - 1 },
});

/** Whether a tile is on the near sidewalk (its whole line: no one goes past the ends). */
export const isSidewalk = (tile: Tile): boolean =>
  tile.col === OUTSIDE_DOOR.col && Number.isInteger(tile.row);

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
