import { describe, expect, it } from 'vitest';
import { createInitialState } from '../sim/state';
import type { Walker } from '../sim/walking';
import { tileToWorld } from './iso';
import { lerpTile, Motion } from './motion';

const walker = (col: number, row: number, path: Walker['path'] = []): Walker => ({
  pos: { col, row },
  path,
  facing: 'colPlus',
});
/** An empty-floor state, so walkers' feet sit on the floor. */
const state = { ...createInitialState(1), items: [] };

/** A Motion whose tick progress the test sets. */
function motionAt(progress: number) {
  const clock = { progress };
  return { motion: new Motion(() => clock.progress), clock };
}

describe('lerpTile', () => {
  it('goes from a to b', () => {
    const a = { col: 1, row: 2 };
    const b = { col: 2, row: 2 };
    expect(lerpTile(a, b, 0)).toEqual(a);
    expect(lerpTile(a, b, 0.25)).toEqual({ col: 1.25, row: 2 });
    expect(lerpTile(a, b, 1)).toEqual(b);
  });
});

describe('Motion', () => {
  it('draws a walker between where it was before the last tick and where it is now', () => {
    const { motion, clock } = motionAt(0.5);
    const w = walker(1, 1, [{ col: 2, row: 1 }]);
    motion.remember([w]);
    w.pos = { col: 1.2, row: 1 }; // the tick moves it
    const drawn = motion.drawn(state, w);
    expect(drawn.pos).toEqual({ col: 1.1, row: 1 });
    expect(drawn.foot).toEqual(tileToWorld({ col: 1.1, row: 1 }));
    clock.progress = 0.99;
    expect(motion.drawn(state, w).pos.col).toBeCloseTo(1.198);
  });

  it('draws a walker it has never seen where the sim has it', () => {
    const { motion } = motionAt(0.5);
    const w = walker(3, 4);
    expect(motion.drawn(state, w).pos).toBe(w.pos);
  });

  it('does not glide across a jump of more than a tile', () => {
    const { motion } = motionAt(0.5);
    const w = walker(0, 0);
    motion.remember([w]);
    w.pos = { col: 4, row: 4 };
    expect(motion.drawn(state, w).pos).toEqual({ col: 4, row: 4 });
  });

  it('counts a walker as moving until it is drawn where it stopped', () => {
    const { motion } = motionAt(0.5);
    const w = walker(1.8, 1, [{ col: 2, row: 1 }]);
    motion.remember([w]);
    w.pos = { col: 2, row: 1 };
    w.path = []; // arrived during the tick
    expect(motion.drawn(state, w).moving).toBe(true);
    motion.remember([w]); // next tick: it stands still
    expect(motion.drawn(state, w).moving).toBe(false);
  });
});
