import { describe, expect, it } from 'vitest';
import { EXPANSIONS } from '../sim/catalog';
import { groundBounds, groundRange } from './backdrop';
import { clampCentre, clampZoom, fitZoom, MAX_ZOOM, MIN_ZOOM, widestZoom } from './camera';
import { floorBounds, worldToTile, type Point } from './iso';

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
    expect(clampZoom(1, 2)).toBe(2);
  });
});

describe('keeping the view on the ground', () => {
  const phone = { width: 430, height: 932 };
  const screens = [
    phone,
    { width: 932, height: 430 },
    { width: 1024, height: 1366 },
    { width: 1280, height: 720 },
    { width: 2560, height: 1440 },
    { width: 3840, height: 2160 },
  ];
  const sizes = [6, ...EXPANSIONS.map((e) => e.size)];

  /** Whether all four corners of the view lie on one of the ground's tiles (`range` both ways). */
  const onGround = (centre: Point, view: (typeof screens)[number], zoom: number, range: number[]) =>
    [-1, 1].every((sx) =>
      [-1, 1].every((sy) => {
        const { col, row } = worldToTile({
          x: centre.x + (sx * view.width) / 2 / zoom,
          y: centre.y + (sy * view.height) / 2 / zoom,
        });
        return range.includes(col) && range.includes(row);
      }),
    );

  it('shows only ground however far the player pans, at every zoom, screen and floor size', () => {
    for (const size of sizes) {
      const ground = groundBounds(size);
      const range = groundRange(size);
      for (const view of screens) {
        for (let zoom = widestZoom(view, ground); zoom <= MAX_ZOOM; zoom++) {
          for (const [x, y] of [
            [0, 0],
            [9e3, 0],
            [-9e3, 0],
            [0, 9e3],
            [0, -9e3],
            [900, 700],
            [-700, 900],
          ] as const) {
            const centre = clampCentre({ x, y }, view, zoom, ground);
            expect(
              onGround(centre, view, zoom, range),
              JSON.stringify({ size, view, zoom, x, y }),
            ).toBe(true);
          }
        }
      }
    }
  });

  it('lets an upright phone zoom out far enough to see the whole starting floor', () => {
    expect(widestZoom(phone, groundBounds(6))).toBe(1);
    expect(floorBounds(6).width).toBeLessThan(phone.width);
  });

  it('leaves a centre alone while the view fits, and slides along the edge past it', () => {
    const view = { width: 200, height: 100 };
    const ground = { x: -500, y: -250, width: 1000, height: 500 };
    // Room to pan: 500 - (200 + 100 * 2) / 2 = 300 px across, 150 up and down.
    expect(clampCentre({ x: 100, y: 50 }, view, 1, ground)).toEqual({ x: 100, y: 50 });
    expect(clampCentre({ x: 400, y: 0 }, view, 1, ground)).toEqual({ x: 300, y: 0 });
    expect(clampCentre({ x: 200, y: 100 }, view, 1, ground)).toEqual({ x: 150, y: 75 });
    expect(clampCentre({ x: 300, y: 50 }, view, 1, ground)).toEqual({ x: 250, y: 25 });
  });

  it('holds the middle of the ground when even the closest zoom cannot fit', () => {
    const ground = { x: -50, y: -25, width: 100, height: 50 };
    const view = { width: 5000, height: 5000 };
    expect(widestZoom(view, ground)).toBe(MAX_ZOOM);
    expect(clampCentre({ x: 40, y: 10 }, view, MAX_ZOOM, ground)).toEqual({ x: 0, y: 0 });
  });
});
