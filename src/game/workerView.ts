import type { Direction, Tile } from '../sim/grid';
import { tileToWorld, type Point } from './iso';
import { TEX } from './placeholderArt';

/**
 * How a worker facing each direction is drawn. Down-right and up-right are drawn;
 * the other two are mirrors (art guide: 2 drawn, 2 mirrored).
 */
export const WORKER_FACING: Record<Direction, { texture: string; flipX: boolean }> = {
  colPlus: { texture: TEX.workerFront, flipX: false }, // down-right
  rowPlus: { texture: TEX.workerFront, flipX: true }, // down-left
  rowMinus: { texture: TEX.workerBack, flipX: false }, // up-right
  colMinus: { texture: TEX.workerBack, flipX: true }, // up-left
};

/** Pixels to lift a walking worker for a simple step bob: up on every other quarter tile. */
export function walkBob(pos: Tile, walking: boolean): number {
  return walking ? Math.floor((pos.col + pos.row) * 4) % 2 : 0;
}

/** Where a worker's feet are drawn, including the walking bob. */
export function workerFoot(worker: { pos: Tile; path: readonly Tile[] }): Point {
  const foot = tileToWorld(worker.pos);
  return { x: foot.x, y: foot.y - walkBob(worker.pos, worker.path.length > 0) };
}
