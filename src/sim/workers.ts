import { TICK_MS } from './clock';
import { DIRECTION_NAMES, DIRECTIONS, type Direction, type Tile } from './grid';
import { isWalkable, routeFor } from './occupancy';
import type { GameState } from './state';

/** Walking speed in tiles per second of sim time. */
export const WORKER_SPEED = 2;
const STEP_PER_TICK = (WORKER_SPEED * TICK_MS) / 1000;

export interface Worker {
  id: number;
  /** Position in tile units. Whole numbers are tile centres; in between while walking. */
  pos: Tile;
  /** Tiles still to walk through, in order. Empty when standing still. */
  path: Tile[];
  facing: Direction;
}

export const STARTING_WORKER_TILE: Tile = { col: 2, row: 2 };

export function createWorker(id: number, tile: Tile): Worker {
  return { id, pos: { ...tile }, path: [], facing: 'colPlus' };
}

/**
 * Sends a worker to a tile. A worker part-way between tiles finishes that step first.
 * Returns false (and keeps the current path) if the goal can't be reached.
 */
export function sendWorker(state: GameState, workerId: number, goal: Tile): boolean {
  const worker = state.workers.find((w) => w.id === workerId);
  if (!worker) return false;
  const stepping = worker.path[0];
  const rest = routeFor(state, stepping ?? worker.pos, goal);
  if (rest === null) return false;
  worker.path = stepping ? [stepping, ...rest] : rest;
  return true;
}

/** Moves every worker one tick along its path. */
export function stepWorkers(state: GameState): void {
  for (const worker of state.workers) stepWorker(state, worker);
}

function stepWorker(state: GameState, worker: Worker): void {
  let budget = STEP_PER_TICK;
  while (budget > 0) {
    const target = worker.path[0];
    if (!target) return;
    const dCol = target.col - worker.pos.col;
    const dRow = target.row - worker.pos.row;
    const dist = Math.abs(dCol) + Math.abs(dRow); // always along one axis
    worker.facing = facingFor(dCol, dRow) ?? worker.facing;

    if (dist > budget) {
      worker.pos.col += Math.sign(dCol) * budget;
      worker.pos.row += Math.sign(dRow) * budget;
      return;
    }
    worker.pos = { col: target.col, row: target.row };
    worker.path.shift();
    budget -= dist;
    rerouteIfBlocked(state, worker);
  }
}

/** On reaching a tile, if furniture now blocks the way ahead, find a new route or stop. */
function rerouteIfBlocked(state: GameState, worker: Worker): void {
  const next = worker.path[0];
  const goal = worker.path.at(-1);
  if (!next || !goal || isWalkable(state, next)) return;
  worker.path = routeFor(state, worker.pos, goal) ?? [];
}

function facingFor(dCol: number, dRow: number): Direction | undefined {
  return DIRECTION_NAMES.find((dir) => {
    const d = DIRECTIONS[dir];
    return d.col === Math.sign(dCol) && d.row === Math.sign(dRow);
  });
}
