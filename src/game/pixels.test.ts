import { describe, expect, it } from 'vitest';
import {
  arrowPixels,
  diamondRows,
  turnArrowPixels,
  doorPixels,
  outlined,
  parsePixels,
} from './pixels';

describe('diamondRows', () => {
  const rows = diamondRows(32, 16);

  it('has one span per pixel row', () => {
    expect(rows).toHaveLength(16);
  });

  it('is 4 px wide at the tips and full width in the middle', () => {
    expect(rows[0]).toEqual([14, 18]);
    expect(rows[7]).toEqual([0, 32]);
    expect(rows[8]).toEqual([0, 32]);
    expect(rows[15]).toEqual([14, 18]);
  });

  it('is symmetric top to bottom', () => {
    for (let y = 0; y < 16; y++) expect(rows[y]).toEqual(rows[15 - y]);
  });
});

describe('turn arrow pixels', () => {
  const grid = turnArrowPixels();
  const filledAt = (x: number, y: number): boolean => !!grid[y]?.[x];

  it('is a ring: filled on the left, bottom and right, hollow in the middle', () => {
    expect(filledAt(1, 8)).toBe(true);
    expect(filledAt(7, 13)).toBe(true);
    expect(filledAt(13, 8)).toBe(true);
    expect(filledAt(7, 8)).toBe(false);
  });

  it('has its gap at the top right, where the arrowhead points', () => {
    expect(filledAt(13, 4)).toBe(false);
    expect(grid.slice(0, 4).some((row) => row.slice(9).some((v) => v))).toBe(true); // the head
  });
});

describe('arrow pixels', () => {
  const grid = arrowPixels();
  const filled = grid.flatMap((row, y) => row.flatMap((v, x) => (v ? [{ x, y }] : [])));

  it('is a solid shape of reasonable size', () => {
    expect(filled.length).toBeGreaterThan(15);
  });

  it('extends further right and down than left and up (points down-right)', () => {
    const cx = filled.reduce((a, p) => a + p.x, 0) / filled.length;
    const maxX = Math.max(...filled.map((p) => p.x));
    const maxY = Math.max(...filled.map((p) => p.y));
    expect(maxX).toBeGreaterThan(cx + 3);
    expect(maxY).toBeGreaterThanOrEqual(6);
  });
});

describe('outlined', () => {
  it('pads by one pixel and rings the shape with the outline index', () => {
    expect(outlined([[1]], 2)).toEqual([
      [0, 2, 0],
      [2, 1, 2],
      [0, 2, 0],
    ]);
  });
});

describe('parsePixels', () => {
  it('maps characters to colour indexes, unknown characters to empty', () => {
    expect(parsePixels(['ab.', '.ba'], { a: 1, b: 2 })).toEqual([
      [1, 2, 0],
      [0, 2, 1],
    ]);
  });

  it('keeps multi-colour shapes when outlining', () => {
    expect(outlined([[1, 3]], 9)[1]).toEqual([9, 1, 3, 9]);
  });
});

describe('doorPixels', () => {
  it('is a framed opening whose columns rise half a pixel per pixel to the right', () => {
    const grid = doorPixels(12, 24);
    expect(grid).toHaveLength(30);
    const bottomOf = (x: number): number => grid.map((row) => row[x] !== 0).lastIndexOf(true);
    expect(bottomOf(0)).toBe(29);
    expect(bottomOf(11)).toBe(24);
    const filled = (x: number): number => grid.filter((row) => row[x] !== 0).length;
    expect(new Set(Array.from({ length: 12 }, (_, x) => filled(x)))).toEqual(new Set([24]));
    expect(grid[20]![1]).toBe(1); // frame at the sides
    expect(grid[20]![6]).toBe(2); // dark inside
  });
});
