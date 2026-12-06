import { describe, expect, it } from 'vitest';
import { DIRECTION_NAMES } from '../sim/grid';
import { TEX } from './placeholderArt';
import { walkBob, WORKER_FACING } from './workerView';

describe('worker facing', () => {
  it('covers all four directions with two drawn textures', () => {
    const textures = new Set(DIRECTION_NAMES.map((d) => WORKER_FACING[d].texture));
    expect(textures).toEqual(new Set([TEX.workerFront, TEX.workerBack]));
  });

  it('mirrors exactly one direction per texture', () => {
    for (const texture of [TEX.workerFront, TEX.workerBack]) {
      const flips = DIRECTION_NAMES.filter((d) => WORKER_FACING[d].texture === texture).map(
        (d) => WORKER_FACING[d].flipX,
      );
      expect(flips.sort()).toEqual([false, true]);
    }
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
