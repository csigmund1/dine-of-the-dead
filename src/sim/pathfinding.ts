import { isOnFloor, neighborsOnFloor, sameTile, type Tile } from './grid';

/** A tile as one number, unique among the tiles on a floor of this size (not off it). */
export const tileIndex = (t: Tile, floorSize: number): number => t.row * floorSize + t.col;

/**
 * Shortest 4-direction path from `start` to the nearest tile where `isGoal` is true, over tiles
 * where `passable` is true. Returns the tiles to step through, excluding `start` and ending at the
 * goal; an empty array if `start` is already a goal; null if no goal can be reached or `start` is
 * off the floor (the search only knows floor tiles: see streetRoute for the sidewalk).
 * Breadth-first with a fixed neighbour order, so the same inputs always give the same path.
 */
export function findPath(
  floorSize: number,
  start: Tile,
  isGoal: (tile: Tile) => boolean,
  passable: (tile: Tile) => boolean,
): Tile[] | null {
  if (!isOnFloor(start, floorSize)) return null;
  if (isGoal(start)) return [];
  return findPathFromAny(floorSize, [start], isGoal, passable)?.slice(1) ?? null;
}

/**
 * Like findPath, but from whichever of `starts` is nearest a goal (ties: the order of `starts`).
 * Returns the tiles from that start (included) to the goal, or null if no goal can be reached.
 */
export function findPathFromAny(
  floorSize: number,
  starts: readonly Tile[],
  isGoal: (tile: Tile) => boolean,
  passable: (tile: Tile) => boolean,
): Tile[] | null {
  const startGoal = starts.find(isGoal);
  if (startGoal) return [startGoal];
  const { cameFrom, goal } = search(floorSize, starts, passable, isGoal);
  if (!goal) return null;
  const path: Tile[] = [goal];
  for (let t = goal; ;) {
    const prev = cameFrom.get(tileIndex(t, floorSize));
    if (!prev || sameTile(prev, t)) return path.reverse(); // a start is its own predecessor
    path.push(prev);
    t = prev;
  }
}

/** Every tile reachable from `start` (included) over passable tiles, as `tileIndex` numbers. */
export function reachableTiles(
  floorSize: number,
  start: Tile,
  passable: (tile: Tile) => boolean,
): Set<number> {
  return new Set(search(floorSize, [start], passable).cameFrom.keys());
}

/**
 * Breadth-first search from all of `starts` at once: where each visited tile was reached from (by
 * tileIndex; a start from itself), and the first tile found where `isGoal` is true, if any (the
 * search stops there).
 */
function search(
  floorSize: number,
  starts: readonly Tile[],
  passable: (tile: Tile) => boolean,
  isGoal: (tile: Tile) => boolean = () => false,
): { cameFrom: Map<number, Tile>; goal?: Tile } {
  const key = (t: Tile): number => tileIndex(t, floorSize);
  const cameFrom = new Map<number, Tile>(starts.map((s) => [key(s), s]));
  const queue: Tile[] = [...starts];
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
