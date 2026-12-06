import { TICK_MS } from './clock';
import { STARTING_FLOOR_SIZE } from './grid';

/** Everything that defines a game in progress. Must stay plain JSON-serializable data. */
export interface GameState {
  /** Total simulated time in ms since the game was created. */
  simTimeMs: number;
  coins: number;
  xp: number;
  brains: number;
  /** The floor is floorSize × floorSize tiles. */
  floorSize: number;
}

export const STARTING_COINS = 100;

export function createInitialState(): GameState {
  return {
    simTimeMs: 0,
    coins: STARTING_COINS,
    xp: 0,
    brains: 0,
    floorSize: STARTING_FLOOR_SIZE,
  };
}

/** Advances the game by one fixed tick. Game rules are added here step by step. */
export function tick(state: GameState): void {
  state.simTimeMs += TICK_MS;
}

export function runTicks(state: GameState, count: number): void {
  for (let i = 0; i < count; i++) tick(state);
}
