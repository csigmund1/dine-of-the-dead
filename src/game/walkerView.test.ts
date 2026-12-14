import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES, type Direction } from '../sim/grid';
import { carriedDepth, FIGURE_FACING, FIGURE_VIEWS } from './walkerView';

describe('carriedDepth', () => {
  it('draws a carried load over a worker facing the viewer and behind one walking away', () => {
    expect(carriedDepth(10, 'colPlus')).toBeGreaterThan(10);
    expect(carriedDepth(10, 'rowPlus')).toBeGreaterThan(10);
    expect(carriedDepth(10, 'rowMinus')).toBeLessThan(10);
    expect(carriedDepth(10, 'colMinus')).toBeLessThan(10);
  });
});

describe('figure facing', () => {
  const facing = FIGURE_FACING;
  const drawn = FIGURE_VIEWS;

  it('covers all four directions with two drawn views', () => {
    const views = new Set(DIRECTION_NAMES.map((d) => facing[d].view));
    expect(views).toEqual(new Set(drawn));
  });

  it('draws SE/front for down-right and NE/back for up-right, unmirrored', () => {
    expect(facing.colPlus).toEqual({ view: drawn[0], flipX: false });
    expect(facing.rowMinus).toEqual({ view: drawn[1], flipX: false });
  });

  it('mirrors exactly one direction per view', () => {
    for (const view of drawn) {
      const flips = DIRECTION_NAMES.filter((d: Direction) => facing[d].view === view).map(
        (d) => facing[d].flipX,
      );
      expect(flips.sort()).toEqual([false, true]);
    }
  });
});
