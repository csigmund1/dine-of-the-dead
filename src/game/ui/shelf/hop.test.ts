import { describe, expect, it } from 'vitest';
import { dropHeight, hopHeight } from './hop';

describe('a new parcel', () => {
  it('hops twice, then rests', () => {
    const heights = Array.from({ length: 27 }, (_, i) => hopHeight(i * 100));
    expect(hopHeight(105)).toBe(4);
    expect(hopHeight(315)).toBe(4);
    expect(heights.slice(5, 26).every((h) => h === 0)).toBe(true);
    expect(hopHeight(2600 + 105)).toBe(4);
  });

  it('drops onto the shelf from above, bounces once and stays', () => {
    expect(dropHeight(0)).toBe(70);
    expect(dropHeight(312)).toBe(0);
    expect(dropHeight(416)).toBe(7);
    expect(dropHeight(520)).toBe(0);
    expect(dropHeight(Infinity)).toBe(0);
  });
});
