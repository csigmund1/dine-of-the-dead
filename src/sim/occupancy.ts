import { DIRECTION_NAMES, isOnFloor, nearestTile, neighbor, sameTile, type Tile } from './grid';
import type { PlacedItem } from './items';
import { findPath } from './pathfinding';
import type { GameState } from './state';
import type { Worker } from './workers';

/**
 * Who is on which tile. Furniture and workers both depend on these rules, so they live here
 * rather than in either module (which would make the two import each other).
 */

export function itemAt(state: GameState, tile: Tile): PlacedItem | undefined {
  return state.items.find((item) => sameTile(item.tile, tile));
}

export function itemById(state: GameState, id: number): PlacedItem | undefined {
  return state.items.find((item) => item.id === id);
}

/** Workers can walk on any floor tile without furniture. */
export function isWalkable(state: GameState, tile: Tile): boolean {
  return itemAt(state, tile) === undefined;
}

/**
 * Tiles a worker is standing on or stepping into. Furniture can't be put there,
 * so a worker is never trapped inside an item.
 */
export function tilesClaimedBy(worker: Worker): Tile[] {
  const here = nearestTile(worker.pos);
  const next = worker.path[0];
  return next && !sameTile(next, here) ? [here, next] : [here];
}

/**
 * A tile is free for furniture if it is on the floor, no worker stands on or is stepping into it,
 * and it holds no item (other than `ignoreId`, the item being moved).
 */
export function isTileFree(state: GameState, tile: Tile, ignoreId?: number): boolean {
  if (!isOnFloor(tile, state.floorSize)) return false;
  if (state.workers.some((w) => tilesClaimedBy(w).some((t) => sameTile(t, tile)))) return false;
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

/** Shortest walkable route to the nearest tile meeting `isGoal` (see findPath), or null. */
export function route(state: GameState, from: Tile, isGoal: (t: Tile) => boolean): Tile[] | null {
  return findPath(state.floorSize, from, isGoal, (t) => isWalkable(state, t));
}
