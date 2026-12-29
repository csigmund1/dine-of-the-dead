import { describe, expect, it } from 'vitest';
import {
  COMMON_LOOKS,
  isSpecial,
  lookForRoll,
  SPECIAL_LOOKS,
  specialShare,
  VIP_LOOKS,
  type Look,
} from './looks';

/** How often each look comes over evenly spread rolls. */
function shares(level: number): Map<Look, number> {
  const rolls = 24_000;
  const counts = new Map<Look, number>();
  for (let i = 0; i < rolls; i++) {
    const look = lookForRoll((i + 0.5) / rolls, level);
    counts.set(look, (counts.get(look) ?? 0) + 1 / rolls);
  }
  return counts;
}

describe('who an ordinary zombie is', () => {
  it('is a special 1 time in 10 at first, and up to 15 in 100 later', () => {
    expect(specialShare(1)).toBeCloseTo(0.1);
    expect(specialShare(8)).toBeCloseTo(0.125);
    expect(specialShare(15)).toBeCloseTo(0.15);
    expect(specialShare(30)).toBeCloseTo(0.15);
  });

  it.each([1, 15])('has every special as often as the next, at level %i', (level) => {
    const come = shares(level);
    for (const look of SPECIAL_LOOKS)
      expect(come.get(look)).toBeCloseTo(specialShare(level) / 12, 3);
    for (const look of COMMON_LOOKS)
      expect(come.get(look)).toBeCloseTo((1 - specialShare(level)) / COMMON_LOOKS.length, 3);
  });

  it('is never a VIP', () => {
    for (const vip of Object.values(VIP_LOOKS)) {
      expect(shares(20).has(vip)).toBe(false);
      expect(isSpecial(vip)).toBe(false);
    }
  });
});
