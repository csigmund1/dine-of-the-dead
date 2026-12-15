import { DOOR_TILE, isOnFloor, nearestTile, neighborsOnFloor, type Tile } from './grid';
import type { PlacedItem } from './items';
import { isTileFree, workTiles } from './occupancy';
import { reachableTiles, tileIndex } from './pathfinding';
import type { GameState } from './state';

/**
 * Where furniture may go. Besides needing a free tile, placing, moving or turning an item must not
 * cut anything off from the door: every item needs a tile it is used from (see workTiles: the one
 * in front of a stove, any beside a table) that a worker can walk to, and everyone on the floor
 * needs a way out.
 */

/** An item as it would stand: a new one (no `id`), or item `id` moved or turned. */
export type Placement = Pick<PlacedItem, 'kind' | 'tile' | 'facing'> & { id?: number };

/**
 * Whether an item may stand as `placement` says. It may not cut off anything that can be reached
 * now (so a layout that is already cut off can still be fixed one move at a time).
 */
export function canPlaceAt(state: GameState, placement: Placement): boolean {
  if (!isTileFree(state, placement.tile, placement.id)) return false;
  const after = cutOff(state, placement);
  if (after.length === 0) return true; // the usual case: no need to look at the layout as it is
  const before = new Set(cutOff(state, null));
  return after.every((key) => before.has(key));
}

/** What would be cut off from the door with `change` made, as keys like 'item:3' or 'worker:1'. */
function cutOff(state: GameState, change: Placement | null): string[] {
  const { floorSize } = state;
  const index = (t: Tile): number => tileIndex(t, floorSize);
  const items: Array<[string, Placement]> = state.items.map((item) => [
    `item:${item.id}`,
    change && item.id === change.id ? change : item,
  ]);
  if (change && change.id === undefined) items.push(['new', change]);
  const walkers: Array<[string, Tile]> = [
    ...state.workers.map((w): [string, Tile] => [`worker:${w.id}`, nearestTile(w.pos)]),
    ...state.customers.map((c): [string, Tile] => [`customer:${c.id}`, nearestTile(c.pos)]),
  ].filter(([, t]) => isOnFloor(t, floorSize)); // zombies out on the sidewalk are outside already

  const blocked = new Set(items.map(([, item]) => index(item.tile)));
  const reached = reachableTiles(floorSize, DOOR_TILE, (t) => !blocked.has(index(t)));
  const isReached = (t: Tile): boolean => isOnFloor(t, floorSize) && reached.has(index(t));
  const usable = (item: Placement): boolean => workTiles(item).some(isReached);
  const canLeave = (t: Tile): boolean =>
    isReached(t) || neighborsOnFloor(t, floorSize).some(isReached);
  return [
    ...items.filter(([, item]) => !usable(item)),
    ...walkers.filter(([, t]) => !canLeave(t)),
  ].map(([key]) => key);
}
