import { TICK_MS } from './clock';
import { DIRECTION_NAMES, DIRECTIONS, sameTile, type Direction, type Tile } from './grid';
import { atTile, isWalkable, route } from './occupancy';
import type { GameState } from './state';

/** Anyone who walks the floor tile by tile: workers and customers. */
export interface Walker {
  /** Position in tile units. Whole numbers are tile centres; in between while walking. */
  pos: Tile;
  /** Tiles still to walk through, in order. Empty when standing still. */
  path: Tile[];
  facing: Direction;
}

/** Distance (tiles) covered in one tick at `tilesPerSecond`. */
export const stepPerTick = (tilesPerSecond: number): number => (tilesPerSecond * TICK_MS) / 1000;

/**
 * Gives a walker a new route, planned by `plan` from where it will next stand still. A walker
 * part-way between tiles finishes that step first. Returns false (and keeps the current path) if
 * `plan` finds no route.
 */
export function planRoute(walker: Walker, plan: (from: Tile) => Tile[] | null): boolean {
  const stepping = walker.path[0];
  const rest = plan(stepping ?? walker.pos);
  if (rest === null) return false;
  walker.path = stepping ? [stepping, ...rest] : rest;
  return true;
}

/** Turns a standing walker to face a neighbouring tile (a stove it uses, a table it sits at). */
export function faceToward(walker: Walker, tile: Tile): void {
  walker.facing = facingFor(tile.col - walker.pos.col, tile.row - walker.pos.row) ?? walker.facing;
}

/**
 * Moves a walker `step` tiles along its path. `seat` is an item tile it may step onto (a
 * customer's chair); everyone else only enters walkable tiles.
 */
export function walk(state: GameState, walker: Walker, step: number, seat?: Tile): void {
  let budget = step;
  while (budget > 0) {
    const target = walker.path[0];
    if (!target) return;
    const dCol = target.col - walker.pos.col;
    const dRow = target.row - walker.pos.row;
    const dist = Math.abs(dCol) + Math.abs(dRow); // always along one axis
    walker.facing = facingFor(dCol, dRow) ?? walker.facing;

    if (dist > budget) {
      walker.pos.col += Math.sign(dCol) * budget;
      walker.pos.row += Math.sign(dRow) * budget;
      return;
    }
    walker.pos = { col: target.col, row: target.row };
    walker.path.shift();
    budget -= dist;
    rerouteIfBlocked(state, walker, seat);
  }
}

/** On reaching a tile, if furniture now blocks the way ahead, find a new route or stop. */
function rerouteIfBlocked(state: GameState, walker: Walker, seat: Tile | undefined): void {
  const next = walker.path[0];
  const goal = walker.path.at(-1);
  if (!next || !goal || isWalkable(state, next) || (seat && sameTile(next, seat))) return;
  walker.path = route(state, walker.pos, atTile(goal), seat) ?? [];
}

function facingFor(dCol: number, dRow: number): Direction | undefined {
  return DIRECTION_NAMES.find((dir) => {
    const d = DIRECTIONS[dir];
    return d.col === Math.sign(dCol) && d.row === Math.sign(dRow);
  });
}
