import { DIRECTION_NAMES, isOnFloor, neighbor, sameTile, type Tile } from './grid';

/**
 * Shortest 4-direction path from `start` to the nearest tile where `isGoal` is true, over tiles
 * where `passable` is true. Returns the tiles to step through, excluding `start` and ending at the
 * goal; an empty array if `start` is already a goal; null if no goal can be reached.
 * Breadth-first with a fixed neighbour order, so the same inputs always give the same path.
 */
export function findPath(
  floorSize: number,
  start: Tile,
  isGoal: (tile: Tile) => boolean,
  passable: (tile: Tile) => boolean,
): Tile[] | null {
  if (isGoal(start)) return [];

  const key = (t: Tile): number => t.row * floorSize + t.col;
  const cameFrom = new Map<number, Tile>([[key(start), start]]);
  const queue: Tile[] = [start];

  // for-of over an array also visits elements pushed during the loop.
  for (const current of queue) {
    for (const dir of DIRECTION_NAMES) {
      const next = neighbor(current, dir);
      if (!isOnFloor(next, floorSize) || cameFrom.has(key(next)) || !passable(next)) continue;
      cameFrom.set(key(next), current);
      if (isGoal(next)) return tracePath(cameFrom, key, start, next);
      queue.push(next);
    }
  }
  return null;
}

/** Goal test for reaching one exact tile. */
export const atTile =
  (goal: Tile) =>
  (t: Tile): boolean =>
    sameTile(t, goal);

/** Goal test for standing on any tile next to `target` (e.g. to use a stove). */
export const besideTile =
  (target: Tile) =>
  (t: Tile): boolean =>
    Math.abs(t.col - target.col) + Math.abs(t.row - target.row) === 1;

function tracePath(
  cameFrom: Map<number, Tile>,
  key: (t: Tile) => number,
  start: Tile,
  goal: Tile,
): Tile[] {
  const path: Tile[] = [];
  let t: Tile | undefined = goal;
  while (t && !sameTile(t, start)) {
    path.push(t);
    t = cameFrom.get(key(t));
  }
  return path.reverse();
}
