import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES } from '../sim/grid';
import { createInitialState } from '../sim/state';
import { tileToWorld } from './iso';
import { TEX } from './placeholderArt';
import { walkBob, walkerFoot, WORKER_FACING, ZOMBIE_FACING } from './walkerView';

describe.each([
  ['worker', WORKER_FACING, [TEX.workerFront, TEX.workerBack]],
  ['zombie', ZOMBIE_FACING, [TEX.zombieFront, TEX.zombieBack]],
] as const)('%s facing', (_name, facing, drawn) => {
  it('covers all four directions with two drawn textures', () => {
    const textures = new Set(DIRECTION_NAMES.map((d) => facing[d].texture));
    expect(textures).toEqual(new Set(drawn));
  });

  it('mirrors exactly one direction per texture', () => {
    for (const texture of drawn) {
      const flips = DIRECTION_NAMES.filter((d) => facing[d].texture === texture).map(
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
    const onFloor = { pos: { col: 2, row: 1 }, path: [], facing: 'colPlus' as const };
    const onChair = { ...onFloor, pos: { ...chair.tile } };
    expect(walkerFoot(state, onFloor)).toEqual(tileToWorld(onFloor.pos));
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
