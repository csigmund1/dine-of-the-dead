/** Length of one simulation tick in sim milliseconds. All game rules advance in whole ticks. */
export const TICK_MS = 100;

/**
 * Turns real elapsed time into a whole number of fixed sim ticks.
 * Leftover time is carried to the next call, so the number of ticks depends only on
 * total elapsed time, never on how it was split into frames.
 */
export class FixedStepClock {
  private carryMs = 0;
  private scale: number;

  constructor(timeScale = 1) {
    this.scale = FixedStepClock.validScale(timeScale);
  }

  get timeScale(): number {
    return this.scale;
  }

  set timeScale(value: number) {
    this.scale = FixedStepClock.validScale(value);
  }

  /** How far (0–1) the time carried over has got toward the next tick. */
  get tickProgress(): number {
    return this.carryMs / TICK_MS;
  }

  /** Feeds in real elapsed milliseconds; returns how many ticks to run now. */
  advance(realMs: number): number {
    if (!(realMs > 0)) return 0;
    this.carryMs += realMs * this.scale;
    const ticks = Math.floor(this.carryMs / TICK_MS);
    this.carryMs -= ticks * TICK_MS;
    return ticks;
  }

  private static validScale(value: number): number {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`timeScale must be a positive number, got ${value}`);
    }
    return value;
  }
}
