import { DIRECTION_NAMES, isOnFloor, neighbor, sameTile, type Tile } from './grid';

/**
 * Shortest 4-direction path from `start` to `goal` over tiles where `passable` is true.
 * Returns the tiles to step through, excluding `start` and ending with `goal`;
 * an empty array if already there; null if the goal can't be reached.
 * Breadth-first with a fixed neighbour order, so the same inputs always give the same path.
 */
export function findPath(
  floorSize: number,
  start: Tile,
  goal: Tile,
  passable: (tile: Tile) => boolean,
): Tile[] | null {
  if (sameTile(start, goal)) return [];
  if (!isOnFloor(goal, floorSize) || !passable(goal)) return null;

  const key = (t: Tile): number => t.row * floorSize + t.col;
  const cameFrom = new Map<number, Tile>([[key(start), start]]);
  const queue: Tile[] = [start];

  // for-of over an array also visits elements pushed during the loop.
  for (const current of queue) {
    for (const dir of DIRECTION_NAMES) {
      const next = neighbor(current, dir);
      if (!isOnFloor(next, floorSize) || cameFrom.has(key(next)) || !passable(next)) continue;
      cameFrom.set(key(next), current);
      if (sameTile(next, goal)) return tracePath(cameFrom, key, start, goal);
      queue.push(next);
    }
  }
  return null;
}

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
