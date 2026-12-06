import type { Tile } from './grid';
import { atTile, route } from './occupancy';
import type { Dish, RecipeId } from './recipes';
import type { GameState } from './state';
import { planRoute, stepPerTick, walk, type Walker } from './walking';

/** Walking speed in tiles per second of sim time. */
export const WORKER_SPEED = 2;

/** What a worker can carry: a whole pot, one serving for a zombie, or dirty plates. */
export type Cargo =
  | { kind: 'pot'; dish: Dish }
  | { kind: 'serving'; recipeId: RecipeId }
  | { kind: 'plates'; count: number };

/** What a worker is doing. Workers pick these up themselves (see jobs.ts). */
export type Task =
  /** Stay at a stove until its dish is cooked. */
  | { kind: 'cook'; stoveId: number }
  /** Carry a finished pot from a stove to a counter (chosen on the way). */
  | { kind: 'deliver'; stoveId: number; counterId: number | null }
  /** Carry one serving from a counter to a seated zombie. */
  | { kind: 'serve'; customerId: number }
  /** Carry the dirty plates from a table to a sink. */
  | { kind: 'clear'; tableId: number };

export interface Worker extends Walker {
  id: number;
  task: Task | null;
  carrying: Cargo | null;
}

export const STARTING_WORKER_TILE: Tile = { col: 2, row: 2 };

export function createWorker(id: number, tile: Tile): Worker {
  return { id, pos: { ...tile }, path: [], facing: 'colPlus', task: null, carrying: null };
}

/** Sends a worker to a tile. Returns false if there is no such worker or no route. */
export function sendWorker(state: GameState, workerId: number, goal: Tile): boolean {
  const worker = state.workers.find((w) => w.id === workerId);
  return !!worker && planRoute(worker, (from) => route(state, from, atTile(goal)));
}

/** Moves every worker one tick along its path. */
export function stepWorkers(state: GameState): void {
  for (const worker of state.workers) walk(state, worker, stepPerTick(WORKER_SPEED));
}
