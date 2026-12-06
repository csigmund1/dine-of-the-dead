import { describe, expect, it } from 'vitest';
import { clampZoom, fitZoom, MAX_ZOOM, MIN_ZOOM } from './camera';

describe('camera zoom', () => {
  it('picks the largest whole zoom that fits', () => {
    // 192x96 floor in an 800x500 view: 800*0.8/192 = 3.33 → 3
    expect(fitZoom({ width: 800, height: 500 }, { width: 192, height: 96 })).toBe(3);
  });

  it('never goes below the minimum or above the maximum', () => {
    expect(fitZoom({ width: 100, height: 100 }, { width: 1000, height: 1000 })).toBe(MIN_ZOOM);
    expect(fitZoom({ width: 10000, height: 10000 }, { width: 10, height: 10 })).toBe(MAX_ZOOM);
  });

  it('rounds and clamps arbitrary zoom values', () => {
    expect(clampZoom(2.4)).toBe(2);
    expect(clampZoom(2.6)).toBe(3);
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(Number.NaN)).toBe(MIN_ZOOM);
  });
});
