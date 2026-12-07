import { DOOR_TILE, nearestTile, neighborsOnFloor, type Tile } from './grid';
import { isTileFree } from './occupancy';
import { reachableTiles, tileIndex } from './pathfinding';
import type { GameState } from './state';

/**
 * Where furniture may go. Besides needing a free tile, placing or moving an item must not cut
 * anything off from the door: every item needs a tile beside it that a worker can walk to, and
 * everyone on the floor needs a way out.
 */

/**
 * Whether an item may go on `tile`: the item `movingId` moved there, or a new item if none is
 * given. It may not cut off anything that can be reached now (so a layout that is already cut off
 * can still be fixed one move at a time).
 */
export function canPlaceAt(state: GameState, tile: Tile, movingId?: number): boolean {
  if (!isTileFree(state, tile, movingId)) return false;
  const after = cutOff(state, { tile, movingId });
  if (after.length === 0) return true; // the usual case: no need to look at the layout as it is
  const before = new Set(cutOff(state, null));
  return after.every((key) => before.has(key));
}

/** What would be cut off from the door with `change` made, as keys like 'item:3' or 'worker:1'. */
function cutOff(
  state: GameState,
  change: { tile: Tile; movingId: number | undefined } | null,
): string[] {
  const { floorSize } = state;
  const index = (t: Tile): number => tileIndex(t, floorSize);
  const items: Array<[string, Tile]> = state.items.map((item) => [
    `item:${item.id}`,
    change && item.id === change.movingId ? change.tile : item.tile,
  ]);
  if (change && change.movingId === undefined) items.push(['new', change.tile]);
  const walkers: Array<[string, Tile]> = [
    ...state.workers.map((w): [string, Tile] => [`worker:${w.id}`, nearestTile(w.pos)]),
    ...state.customers.map((c): [string, Tile] => [`customer:${c.id}`, nearestTile(c.pos)]),
  ];

  const blocked = new Set(items.map(([, t]) => index(t)));
  const reached = reachableTiles(floorSize, DOOR_TILE, (t) => !blocked.has(index(t)));
  const isReached = (t: Tile): boolean =>
    reached.has(index(t)) || neighborsOnFloor(t, floorSize).some((n) => reached.has(index(n)));
  return [...items, ...walkers].filter(([, t]) => !isReached(t)).map(([key]) => key);
}
