import { describe, expect, it } from 'vitest';
import { bentPage, LANDED, lifted } from './pageBend';

const edge = (t: number) => bentPage(t, 170).at(-1)!;

describe('a turning page', () => {
  it('starts flat on its own side and lies flat on the other from the moment it lands', () => {
    expect(edge(0)).toEqual({ x: 170, z: 0, lean: 0 });
    for (const t of [LANDED, 0.8, 0.9, 1]) {
      expect(edge(t).x).toBeCloseTo(-170, 5); // no spring, no bounce
      expect(edge(t).z).toBeCloseTo(0, 5);
      expect(lifted(t)).toBeCloseTo(0, 5);
    }
  });

  it('comes toward the player on its way over', () => {
    expect(edge(LANDED / 2).z).toBeGreaterThan(100);
    expect(lifted(LANDED / 2)).toBeCloseTo(1, 5);
  });

  it('never stretches: every step along it is one pixel', () => {
    const page = bentPage(0.4, 170);
    for (let i = 1; i < page.length; i++)
      expect(Math.hypot(page[i]!.x - page[i - 1]!.x, page[i]!.z - page[i - 1]!.z)).toBeCloseTo(
        1,
        5,
      );
  });

  it('moves its free edge only one way across the book', () => {
    const across = Array.from({ length: 38 }, (_, i) => edge((i / 37) * LANDED).x);
    for (let i = 1; i < across.length; i++)
      expect(across[i]).toBeLessThanOrEqual(across[i - 1]! + 1);
  });
});
