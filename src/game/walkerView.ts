import { nearestTile, type Direction, type Tile } from '../sim/grid';
import { itemAt } from '../sim/occupancy';
import type { GameState } from '../sim/state';
import type { Walker } from '../sim/walking';
import { depthAt, tileToWorld, type Point } from './iso';
import { itemTopY, TEX } from './placeholderArt';

/** One of a figure's two drawn views (a placeholder texture or a sprite direction), maybe mirrored. */
export interface Facing<V extends string = string> {
  view: V;
  flipX: boolean;
}

/**
 * How a walker facing each direction is drawn from its two drawn views: `front` faces down-right
 * and `back` faces up-right; the other two directions are mirrors (art guide: 2 drawn, 2 mirrored).
 */
function facings<V extends string>(front: V, back: V): Record<Direction, Facing<V>> {
  return {
    colPlus: { view: front, flipX: false }, // down-right
    rowPlus: { view: front, flipX: true }, // down-left
    rowMinus: { view: back, flipX: false }, // up-right
    colMinus: { view: back, flipX: true }, // up-left
  };
}

/** The worker's drawn directions in its sprite: SE faces down-right, NE up-right. */
export const WORKER_VIEWS = ['se', 'ne'] as const;
export type WorkerView = (typeof WORKER_VIEWS)[number];
export const WORKER_FACING = facings(...WORKER_VIEWS);
export const ZOMBIE_FACING = facings<string>(TEX.zombieFront, TEX.zombieBack);

/** Pixels to lift a placeholder figure for a fake step bob: up on every other quarter tile. */
export function walkBob(pos: Tile, walking: boolean): number {
  return walking ? Math.floor((pos.col + pos.row) * 4) % 2 : 0;
}

/** How far (px) a figure on an item sinks below the item's top: sitting in a chair, not on it. */
const SEAT_SINK = 3;

/**
 * Where a walker's feet are drawn: on its tile, raised onto the top of any item it is on (a
 * customer in its chair).
 */
export function walkerFoot(state: GameState, walker: Walker): Point {
  const foot = tileToWorld(walker.pos);
  const under = itemAt(state, nearestTile(walker.pos));
  const lift = under ? itemTopY(under.kind) - SEAT_SINK : 0;
  return { x: foot.x, y: foot.y - lift };
}

/** Just in front of the tile's own depth, so anyone on an item (a chair) draws over it. */
export const walkerDepth = (walker: Walker): number => depthAt(tileToWorld(walker.pos)) + 0.25;

export const isWalking = (walker: Walker): boolean => walker.path.length > 0;
