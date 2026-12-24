import { DOOR_TILE, type Direction, type Tile } from '../sim/grid';
import { OUTSIDE_DOOR } from '../sim/street';
import { wallDepth } from './backdrop';
import { depthAt, ON_TILE, tileToWorld, type Point } from './iso';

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

/** Puts everyone on the sidewalk behind everything standing on the diner's side of its wall. */
const OUTSIDE = -100_000;

/**
 * A walker's draw order. On the floor it is just in front of its tile's own depth, so anyone on an
 * item (a chair) draws over it. The shopfront is one long wall between the sidewalk and the floor,
 * but a figure is wider than a wall segment, so going by depth alone would draw a walker outside
 * over the segment next to it:
 * - on the sidewalk it is behind the whole wall, showing only through the windows and doorway;
 * - stepping through the doorway it is over the wall and the doorway's far jamb but behind the near
 *   jamb and lintel (see wallSegments).
 */
export function walkerDepth(pos: Tile): number {
  const depth = depthAt(tileToWorld(pos)) + ON_TILE.walker;
  if (pos.col <= OUTSIDE_DOOR.col) return depth + OUTSIDE;
  // Between sidewalk (col -1) and door tile (col 0): up to a tile's depth short of the near jamb.
  if (pos.col < DOOR_TILE.col) return wallDepth(DOOR_TILE) + pos.col;
  return depth;
}

/**
 * Depth of anything on a figure's front (a worker's load, the DJ's sound waves), from the figure's
 * own depth: over it facing the viewer, hidden behind its back when it faces away.
 */
export const frontDepth = (figureDepth: number, facing: Direction): number =>
  figureDepth + (FIGURE_FACING[facing].view === 'se' ? 0.1 : -0.1);

/** A point measured per drawn view, from the feet, mirrored with the figure for its facing. */
export function pointFacing(points: Record<FigureView, Point>, facing: Direction): Point {
  const { view, flipX } = FIGURE_FACING[facing];
  const { x, y } = points[view];
  return { x: flipX ? -x : x, y };
}
