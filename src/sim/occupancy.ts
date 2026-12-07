import {
  DIRECTION_NAMES,
  DOOR_TILE,
  isOnFloor,
  nearestTile,
  neighbor,
  sameTile,
  type Tile,
} from './grid';
import { ofKind, type ItemKind, type ItemOf, type PlacedItem } from './items';
import { findPath, tileIndex } from './pathfinding';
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

/**
 * Which floor tiles hold furniture, by tileIndex (1 = an item stands there). Route searches run many
 * times a tick, so the grid is kept per game and rebuilt only when the layout changes (an item
 * placed, moved or removed, or the floor grown) rather than scanning every item for every tile.
 */
interface LayoutGrid {
  floorSize: number;
  /** The tile of each item, in `state.items` order, when the grid was built. */
  itemTiles: number[];
  blocked: Uint8Array;
}

const layoutGrids = new WeakMap<GameState, LayoutGrid>();

function layoutGrid(state: GameState): LayoutGrid {
  const { floorSize, items } = state;
  const cached = layoutGrids.get(state);
  if (
    cached?.floorSize === floorSize &&
    cached.itemTiles.length === items.length &&
    items.every((item, i) => cached.itemTiles[i] === tileIndex(item.tile, floorSize))
  ) {
    return cached;
  }
  const itemTiles = items.map((item) => tileIndex(item.tile, floorSize));
  const blocked = new Uint8Array(floorSize * floorSize);
  for (const index of itemTiles) blocked[index] = 1;
  const grid = { floorSize, itemTiles, blocked };
  layoutGrids.set(state, grid);
  return grid;
}

/** A test for "may step onto this floor tile": no furniture, or it is `seat` (see canEnter). */
function enterable(state: GameState, seat?: Tile): (tile: Tile) => boolean {
  const { blocked, floorSize } = layoutGrid(state);
  return (t) => blocked[tileIndex(t, floorSize)] === 0 || (!!seat && sameTile(t, seat));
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

/** Goal: stand on any tile next to `target` (e.g. to use a stove). */
export const besideTile =
  (target: Tile) =>
  (t: Tile): boolean =>
    DIRECTION_NAMES.some((d) => sameTile(neighbor(target, d), t));

/** Whether a walker may step onto `tile`: any walkable tile, plus its own `seat` (a chair). */
export function canEnter(state: GameState, tile: Tile, seat?: Tile): boolean {
  return isOnFloor(tile, state.floorSize) && enterable(state, seat)(tile);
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
  return findPath(state.floorSize, from, isGoal, enterable(state, seat));
}
