import { neighborsOnFloor, sameTile, type Tile } from './grid';

/** A tile as one number, unique among the tiles on a floor of this size (not off it). */
export const tileIndex = (t: Tile, floorSize: number): number => t.row * floorSize + t.col;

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
  const { cameFrom, goal } = search(floorSize, start, passable, isGoal);
  if (!goal) return null;
  const path: Tile[] = [];
  for (let t: Tile | undefined = goal; t && !sameTile(t, start);) {
    path.push(t);
    t = cameFrom.get(tileIndex(t, floorSize));
  }
  return path.reverse();
}

/** Every tile reachable from `start` (included) over passable tiles, as `tileIndex` numbers. */
export function reachableTiles(
  floorSize: number,
  start: Tile,
  passable: (tile: Tile) => boolean,
): Set<number> {
  return new Set(search(floorSize, start, passable).cameFrom.keys());
}

/**
 * Breadth-first search from `start`: where each visited tile was reached from (by tileIndex), and
 * the first tile found where `isGoal` is true, if any (the search stops there).
 */
function search(
  floorSize: number,
  start: Tile,
  passable: (tile: Tile) => boolean,
  isGoal: (tile: Tile) => boolean = () => false,
): { cameFrom: Map<number, Tile>; goal?: Tile } {
  const key = (t: Tile): number => tileIndex(t, floorSize);
  const cameFrom = new Map<number, Tile>([[key(start), start]]);
  const queue: Tile[] = [start];
  // for-of over an array also visits elements pushed during the loop.
  for (const current of queue) {
    for (const next of neighborsOnFloor(current, floorSize)) {
      if (cameFrom.has(key(next)) || !passable(next)) continue;
      cameFrom.set(key(next), current);
      if (isGoal(next)) return { cameFrom, goal: next };
      queue.push(next);
    }
  }
  return { cameFrom };
}
