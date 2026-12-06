import { describe, expect, it } from 'vitest';
import { FixedStepClock, TICK_MS } from './clock';

describe('FixedStepClock', () => {
  it('turns elapsed time into whole ticks', () => {
    const clock = new FixedStepClock();
    expect(clock.advance(TICK_MS * 3)).toBe(3);
  });

  it('carries leftover time to the next call', () => {
    const clock = new FixedStepClock();
    expect(clock.advance(TICK_MS * 0.6)).toBe(0);
    expect(clock.advance(TICK_MS * 0.6)).toBe(1);
    expect(clock.advance(TICK_MS * 0.8)).toBe(1);
  });

  it('gives the same tick count however the time is split into frames', () => {
    const oneGo = new FixedStepClock();
    const total = oneGo.advance(10_000);

    const frames = new FixedStepClock();
    let sum = 0;
    for (let i = 0; i < 600; i++) sum += frames.advance(10_000 / 600);

    expect(sum).toBe(total);
    expect(total).toBe(100);
  });

  it('applies the time scale', () => {
    const clock = new FixedStepClock(10);
    expect(clock.advance(1000)).toBe((1000 * 10) / TICK_MS);
    clock.timeScale = 0.5;
    expect(clock.advance(1000)).toBe((1000 * 0.5) / TICK_MS);
  });

  it('ignores zero, negative and invalid elapsed time', () => {
    const clock = new FixedStepClock();
    expect(clock.advance(0)).toBe(0);
    expect(clock.advance(-500)).toBe(0);
    expect(clock.advance(Number.NaN)).toBe(0);
  });

  it('rejects invalid time scales', () => {
    expect(() => new FixedStepClock(0)).toThrow(RangeError);
    expect(() => new FixedStepClock(-1)).toThrow(RangeError);
    const clock = new FixedStepClock();
    expect(() => (clock.timeScale = Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
