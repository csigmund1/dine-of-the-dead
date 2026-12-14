import {
  DIRECTION_NAMES,
  DOOR_TILE,
  isOnFloor,
  nearestTile,
  neighbor,
  sameTile,
  type Tile,
} from './grid';
import { ofKind, usedFrom, type ItemKind, type ItemOf, type PlacedItem } from './items';
import { findPath } from './pathfinding';
import type { GameState } from './state';
import type { Walker } from './walking';

/**
 * Who is on which tile. Furniture, workers and customers all depend on these rules, so they live
 * here rather than in any one of those modules (which would make them import each other).
 */

export function itemAt(state: GameState, tile: Tile): PlacedItem | undefined {
  return state.items.find((item) => sameTile(item.tile, tile));
}

export function itemById(state: GameState, id: number): PlacedItem | undefined {
  return state.items.find((item) => item.id === id);
}

/** The item with this id if it is of this kind (e.g. the table a task refers to). */
export function itemOfKindById<K extends ItemKind>(
  state: GameState,
  id: number,
  kind: K,
): ItemOf<K> | undefined {
  const item = itemById(state, id);
  return ofKind(kind)(item) ? item : undefined;
}

/** Workers can walk on any floor tile without furniture. */
function isWalkable(state: GameState, tile: Tile): boolean {
  return itemAt(state, tile) === undefined;
}

/**
 * Tiles someone is standing (or sitting) on or stepping into. Furniture can't be put there or
 * moved away from there, so no one is ever trapped inside an item or left sitting on nothing.
 */
export function tilesClaimedBy(walker: Walker): Tile[] {
  const here = nearestTile(walker.pos);
  const next = walker.path[0];
  return next && !sameTile(next, here) ? [here, next] : [here];
}

const claims = (walker: Walker, tile: Tile): boolean =>
  tilesClaimedBy(walker).some((t) => sameTile(t, tile));

export function isClaimed(state: GameState, tile: Tile): boolean {
  const here = (w: Walker): boolean => claims(w, tile);
  return state.workers.some(here) || state.customers.some(here);
}

/**
 * Whether a worker may stand on this tile without crowding: not the doorway (customers come
 * through it), and no other worker is on it, stepping into it or heading for it.
 */
export function isRoomFor(state: GameState, worker: Walker, tile: Tile): boolean {
  if (sameTile(tile, DOOR_TILE)) return false;
  return !state.workers.some(
    (w) => w !== worker && (claims(w, tile) || sameTile(w.path.at(-1) ?? w.pos, tile)),
  );
}

/**
 * A tile is free for furniture if it is on the floor, is not the door, nobody claims it, and it
 * holds no item (other than `ignoreId`, the item being moved).
 */
export function isTileFree(state: GameState, tile: Tile, ignoreId?: number): boolean {
  if (!isOnFloor(tile, state.floorSize) || sameTile(tile, DOOR_TILE)) return false;
  if (isClaimed(state, tile)) return false;
  const occupant = itemAt(state, tile);
  return occupant === undefined || occupant.id === ignoreId;
}

/** Goal: stand on exactly this tile. */
export const atTile =
  (goal: Tile) =>
  (t: Tile): boolean =>
    sameTile(t, goal);

/**
 * The tiles a worker may stand on to use an item: the tile in front of it, or for a table any tile
 * beside it. Some may be off the floor.
 */
export function workTiles(item: Pick<PlacedItem, 'kind' | 'tile' | 'facing'>): Tile[] {
  return usedFrom(item.kind) === 'anySide'
    ? DIRECTION_NAMES.map((d) => neighbor(item.tile, d))
    : [neighbor(item.tile, item.facing)];
}

/** Goal: stand where `item` is used from (see workTiles). */
export function atWorkTile(item: PlacedItem): (t: Tile) => boolean {
  const tiles = workTiles(item);
  return (t) => tiles.some((w) => sameTile(w, t));
}

/** Whether a walker may step onto `tile`: any walkable tile, plus its own `seat` (a chair). */
export function canEnter(state: GameState, tile: Tile, seat?: Tile): boolean {
  return isWalkable(state, tile) || (!!seat && sameTile(tile, seat));
}

/**
 * Shortest walkable route to the nearest tile meeting `isGoal` (see findPath), or null. `seat` is
 * one item tile the walker may also enter: the chair a customer is heading for.
 */
export function route(
  state: GameState,
  from: Tile,
  isGoal: (t: Tile) => boolean,
  seat?: Tile,
): Tile[] | null {
  return findPath(state.floorSize, from, isGoal, (t) => canEnter(state, t, seat));
}
