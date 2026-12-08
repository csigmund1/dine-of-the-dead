import { describe, expect, it } from 'vitest';
import { nextRandom, pickRandom, randomBetween } from './random';

describe('seeded random', () => {
  it('gives the same sequence for the same seed', () => {
    const a = { rngState: 7 };
    const b = { rngState: 7 };
    const seqA = Array.from({ length: 5 }, () => nextRandom(a));
    const seqB = Array.from({ length: 5 }, () => nextRandom(b));
    expect(seqA).toEqual(seqB);
    expect(new Set(seqA).size).toBe(5);
  });

  it('gives different sequences for different seeds', () => {
    expect(nextRandom({ rngState: 1 })).not.toBe(nextRandom({ rngState: 2 }));
  });

  it('stays in [0, 1) and keeps its state a 32-bit unsigned integer', () => {
    const source = { rngState: 0xffffffff };
    for (let i = 0; i < 1000; i++) {
      const r = nextRandom(source);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
      expect(Number.isInteger(source.rngState)).toBe(true);
      expect(source.rngState).toBeGreaterThanOrEqual(0);
      expect(source.rngState).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it('picks every element of a list eventually, and nothing from an empty one', () => {
    const source = { rngState: 3 };
    const seen = new Set(Array.from({ length: 100 }, () => pickRandom(source, ['a', 'b', 'c'])));
    expect(seen).toEqual(new Set(['a', 'b', 'c']));
    expect(pickRandom(source, [])).toBeUndefined();
  });

  it('randomBetween stays in range', () => {
    const source = { rngState: 9 };
    for (let i = 0; i < 100; i++) {
      const r = randomBetween(source, 8, 16);
      expect(r).toBeGreaterThanOrEqual(8);
      expect(r).toBeLessThan(16);
    }
  });
});
