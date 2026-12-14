import type { Direction, Tile } from '../sim/grid';
import { depthAt, tileToWorld } from './iso';

/** The drawn directions of a character sprite (worker, zombie): SE faces down-right, NE up-right. */
export const FIGURE_VIEWS = ['se', 'ne'] as const;
export type FigureView = (typeof FIGURE_VIEWS)[number];

/** One of a figure's two drawn views, maybe mirrored. */
interface Facing {
  view: FigureView;
  flipX: boolean;
}

/**
 * How a figure facing each direction is drawn: the other two directions are mirrors of the drawn
 * ones (art guide: 2 drawn, 2 mirrored).
 */
export const FIGURE_FACING: Record<Direction, Facing> = {
  colPlus: { view: 'se', flipX: false }, // down-right
  rowPlus: { view: 'se', flipX: true }, // down-left
  rowMinus: { view: 'ne', flipX: false }, // up-right
  colMinus: { view: 'ne', flipX: true }, // up-left
};

/** Just in front of the tile's own depth, so anyone on an item (a chair) draws over it. */
export const walkerDepth = (pos: Tile): number => depthAt(tileToWorld(pos)) + 0.25;

/**
 * Depth of what a worker carries in front of its belly, from the worker's own depth: over the
 * worker facing the viewer, hidden behind its back when it walks away.
 */
export const carriedDepth = (workerDepth: number, facing: Direction): number =>
  workerDepth + (FIGURE_FACING[facing].view === 'se' ? 0.1 : -0.1);
