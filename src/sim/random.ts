/**
 * Seeded randomness for the sim. The generator's state lives in GameState, so a saved game
 * continues the same sequence and tests are repeatable. (Math.random is banned in src/sim.)
 */

export interface RandomSource {
  /** Mulberry32 state: any 32-bit unsigned integer. */
  rngState: number;
}

/** A number in [0, 1). Advances the generator. */
export function nextRandom(source: RandomSource): number {
  source.rngState = (source.rngState + 0x6d2b79f5) >>> 0;
  let t = source.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A random element of `list`, or undefined if it is empty. */
export function pickRandom<T>(source: RandomSource, list: readonly T[]): T | undefined {
  if (list.length === 0) return undefined;
  return list[Math.floor(nextRandom(source) * list.length)];
}

/** A random whole number from `min` to `max`, both included. */
export function randomWhole(source: RandomSource, min: number, max: number): number {
  return min + Math.floor(nextRandom(source) * (max - min + 1));
}

/** A random number in [min, max). */
export function randomBetween(source: RandomSource, min: number, max: number): number {
  return min + nextRandom(source) * (max - min);
}
