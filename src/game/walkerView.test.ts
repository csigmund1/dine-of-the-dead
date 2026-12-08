import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES, type Direction } from '../sim/grid';
import { createInitialState } from '../sim/state';
import { tileToWorld } from './iso';
import { TEX } from './placeholderArt';
import {
  carriedDepth,
  walkBob,
  walkerFoot,
  WORKER_FACING,
  ZOMBIE_FACING,
  type Facing,
} from './walkerView';

describe('carriedDepth', () => {
  it('draws a carried load over a worker facing the viewer and behind one walking away', () => {
    expect(carriedDepth(10, 'colPlus')).toBeGreaterThan(10);
    expect(carriedDepth(10, 'rowPlus')).toBeGreaterThan(10);
    expect(carriedDepth(10, 'rowMinus')).toBeLessThan(10);
    expect(carriedDepth(10, 'colMinus')).toBeLessThan(10);
  });
});

describe.each([
  ['worker', WORKER_FACING, ['se', 'ne']],
  ['zombie', ZOMBIE_FACING, [TEX.zombieFront, TEX.zombieBack]],
] as const)('%s facing', (_name, facing: Record<Direction, Facing>, drawn) => {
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
      const flips = DIRECTION_NAMES.filter((d) => facing[d].view === view).map(
        (d) => facing[d].flipX,
      );
      expect(flips.sort()).toEqual([false, true]);
    }
  });
});

describe('walkerFoot', () => {
  it('draws someone on an item (a chair) raised onto it', () => {
    const state = createInitialState();
    const chair = state.items.find((i) => i.kind === 'chair')!;
    const onFloor = { col: 2, row: 1 };
    const onChair = { ...chair.tile };
    expect(walkerFoot(state, onFloor)).toEqual(tileToWorld(onFloor));
    expect(walkerFoot(state, onChair).y).toBeLessThan(tileToWorld(chair.tile).y);
  });
});

describe('walkBob', () => {
  it('is zero when standing', () => {
    expect(walkBob({ col: 1.3, row: 0 }, false)).toBe(0);
  });

  it('alternates while walking', () => {
    expect(walkBob({ col: 1, row: 0 }, true)).toBe(0);
    expect(walkBob({ col: 1.25, row: 0 }, true)).toBe(1);
    expect(walkBob({ col: 1.5, row: 0 }, true)).toBe(0);
  });
});
