import { describe, expect, it } from 'vitest';
import { knockFrame } from './parcelArt';

describe('the parcel on the stand', () => {
  it('stands still at first, knocks for half a second, then rests', () => {
    expect(knockFrame(0)).toBeNull();
    expect(knockFrame(699)).toBeNull();
    expect(Array.from({ length: 9 }, (_, i) => knockFrame(700 + 65 * i))).toEqual([
      1,
      2,
      1,
      2,
      3,
      4,
      5,
      6,
      null,
    ]);
    expect(knockFrame(3000)).toBeNull();
    expect(knockFrame(3300)).toBe(1);
  });
});
