import { TICK_MS } from './clock';
import { STARTING_FLOOR_SIZE } from './grid';
import { placeItem, STARTING_LAYOUT, type PlacedItem } from './items';
import { updateJobs } from './jobs';
import { STARTING_RECIPES, type RecipeId } from './recipes';
import { createWorker, STARTING_WORKER_TILE, stepWorkers, type Worker } from './workers';

/** Everything that defines a game in progress. Must stay plain JSON-serializable data. */
export interface GameState {
  /** Total simulated time in ms since the game was created. */
  simTimeMs: number;
  coins: number;
  xp: number;
  brains: number;
  /** The floor is floorSize × floorSize tiles. */
  floorSize: number;
  items: PlacedItem[];
  nextItemId: number;
  workers: Worker[];
  knownRecipes: RecipeId[];
}

export const STARTING_COINS = 100;

export function createInitialState(): GameState {
  const state: GameState = {
    simTimeMs: 0,
    coins: STARTING_COINS,
    xp: 0,
    brains: 0,
    floorSize: STARTING_FLOOR_SIZE,
    items: [],
    nextItemId: 1,
    workers: [createWorker(1, STARTING_WORKER_TILE)],
    knownRecipes: [...STARTING_RECIPES],
  };
  for (const { kind, tile } of STARTING_LAYOUT) {
    if (!placeItem(state, kind, tile)) throw new Error(`Starting layout blocked at ${kind}`);
  }
  return state;
}

/** Advances the game by one fixed tick. Game rules are added here step by step. */
export function tick(state: GameState): void {
  state.simTimeMs += TICK_MS;
  stepWorkers(state);
  updateJobs(state);
}

export function runTicks(state: GameState, count: number): void {
  for (let i = 0; i < count; i++) tick(state);
}
