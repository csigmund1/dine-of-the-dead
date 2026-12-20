import { describe, expect, it } from 'vitest';
import {
  diamondRows,
  mirrored,
  outlined,
  parsePixels,
  arcPoint,
  THOUGHT_BUBBLE,
  thoughtBubblePixels,
  TURN_ARC,
  turnArrowPixels,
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
  const { grid, pivot } = turnArrowPixels();
  const filled = grid.flatMap((row, y) => row.flatMap((v, x) => (v ? [{ x, y }] : [])));
  const rightEnd = { x: pivot.x + TURN_ARC.rx, y: pivot.y };

  const near = (t: { x: number; y: number }): boolean =>
    filled.some((p) => Math.hypot(p.x + 0.5 - t.x, p.y + 0.5 - t.y) < 1.5);

  it('runs along the arc from below the tile round to the right end', () => {
    const start = arcPoint(TURN_ARC.startDeg, TURN_ARC);
    expect(near({ x: pivot.x + start.x, y: pivot.y + start.y })).toBe(true);
    expect(near(rightEnd)).toBe(true);
  });

  it('leaves the inside of the arc and the left of the pivot empty', () => {
    expect(grid[pivot.y + 2]?.[pivot.x + 6]).toBe(0);
    expect(filled.every((p) => p.x >= pivot.x)).toBe(true);
  });

  it('ends in an arrowhead pointing up, above the right end', () => {
    const top = Math.min(...filled.map((p) => p.y));
    expect(top).toBeLessThanOrEqual(rightEnd.y - 3);
    const headRow = filled.filter((p) => p.y === top);
    expect(headRow.every((p) => Math.abs(p.x + 0.5 - rightEnd.x) < 2)).toBe(true);
  });
});

describe('mirrored', () => {
  it('flips each row left to right', () => {
    expect(mirrored([[1, 2, 0]])).toEqual([[0, 2, 1]]);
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

describe('thoughtBubblePixels', () => {
  const { grid, content, tip } = thoughtBubblePixels();
  const at = (x: number, y: number): number => grid[y]?.[x] ?? 0;

  it('has a filled body big enough for a 22×22 picture round its centre', () => {
    for (let y = content.y - 11; y < content.y + 11; y++)
      for (let x = content.x - 11; x < content.x + 11; x++) expect(at(x, y)).toBe(2);
  });

  it('ends its tail at the bottom of the grid, left of the body, under two separate dots', () => {
    expect(tip.y).toBe(grid.length);
    expect(tip.x).toBeLessThan(content.x);
    // Below the body's outline, the rows holding something come in two runs: the two dots.
    const below = grid.slice(THOUGHT_BUBBLE.body.h + 2).map((row) => row.some((v) => v));
    const runs = below.filter((filled, y) => filled && !below[y - 1]).length;
    expect(runs).toBe(2);
  });
});
