import { nearestTile, type Direction, type Tile } from '../sim/grid';
import { itemAt } from '../sim/occupancy';
import type { GameState } from '../sim/state';
import type { Walker } from '../sim/walking';
import { tileToWorld, type Point } from './iso';
import { itemTopY, TEX } from './placeholderArt';

export interface FacingSprite {
  texture: string;
  flipX: boolean;
}

/**
 * How a walker facing each direction is drawn from its two drawn views: `front` faces down-right
 * and `back` faces up-right; the other two directions are mirrors (art guide: 2 drawn, 2 mirrored).
 */
function facingSprites(front: string, back: string): Record<Direction, FacingSprite> {
  return {
    colPlus: { texture: front, flipX: false }, // down-right
    rowPlus: { texture: front, flipX: true }, // down-left
    rowMinus: { texture: back, flipX: false }, // up-right
    colMinus: { texture: back, flipX: true }, // up-left
  };
}

export const WORKER_FACING = facingSprites(TEX.workerFront, TEX.workerBack);
export const ZOMBIE_FACING = facingSprites(TEX.zombieFront, TEX.zombieBack);

/** Pixels to lift a walking figure for a simple step bob: up on every other quarter tile. */
export function walkBob(pos: Tile, walking: boolean): number {
  return walking ? Math.floor((pos.col + pos.row) * 4) % 2 : 0;
}

/** How far (px) a figure on an item sinks below the item's top: sitting in a chair, not on it. */
const SEAT_SINK = 3;

/**
 * Where a walker's feet are drawn: on its tile, bobbing while walking, and raised onto the top of
 * any item it is on (a customer in its chair).
 */
export function walkerFoot(state: GameState, walker: Walker): Point {
  const foot = tileToWorld(walker.pos);
  const under = itemAt(state, nearestTile(walker.pos));
  const lift = under ? itemTopY(under.kind) - SEAT_SINK : 0;
  return { x: foot.x, y: foot.y - lift - walkBob(walker.pos, walker.path.length > 0) };
}
