import { describe, expect, it } from 'vitest';
import { ScrapbookMotion } from './scrapbookMotion';
import { Spreads, type Spread } from './spreads';

const spreads = new Spreads(13, 8);
const guest = (i: number): Spread => ({ kind: 'guest', i });
const run = (motion: ScrapbookMotion, ms: number) => {
  for (let i = 0; i < ms; i += 10) motion.step(10, false);
};
function lyingOpen(): ScrapbookMotion {
  const motion = new ScrapbookMotion();
  motion.show();
  run(motion, 1000);
  return motion;
}

describe('ScrapbookMotion', () => {
  it('rises shut, then swings open, and shuts before it sinks', () => {
    const motion = new ScrapbookMotion();
    motion.show();
    run(motion, 200);
    expect(motion.risen).toBeGreaterThan(0);
    expect(motion.opened).toBe(0);
    run(motion, 200);
    expect(motion.risen).toBe(1);
    expect(motion.opened).toBeGreaterThan(0);
    expect(motion.ready).toBe(false);
    run(motion, 500);
    expect(motion.ready).toBe(true);

    motion.close();
    run(motion, 100);
    expect(motion.risen).toBe(1);
    expect(motion.opened).toBeLessThan(1);
    run(motion, 500);
    expect(motion.isUp).toBe(false);
  });

  it('takes longer to flip to a zombie further back, and ends there', () => {
    const time = (to: Spread) => {
      const motion = lyingOpen();
      motion.turnTo(to, spreads, true, false);
      let ms = 0;
      while (motion.flight) {
        motion.step(10, false);
        ms += 10;
      }
      expect(motion.here).toEqual(to);
      return ms;
    };
    expect(time(guest(12))).toBeGreaterThan(time(guest(0)));
    expect(time(guest(12))).toBeLessThan(1000);
  });

  it('ends a turn under way when another is asked for', () => {
    const motion = lyingOpen();
    motion.turnTo(guest(3), spreads, true, false);
    run(motion, 100);
    motion.turnTo(guest(4), spreads, false, false);
    expect(motion.flight?.path).toEqual([guest(3), guest(4)]);
  });

  it('turns nothing before it lies open, nor to where it is', () => {
    const motion = new ScrapbookMotion();
    motion.show();
    motion.turnTo(guest(3), spreads, true, false);
    expect(motion.here).toEqual({ kind: 'photos', n: 0 });
    const open = lyingOpen();
    open.turnTo(open.here, spreads, true, false);
    expect(open.flight).toBeNull();
  });

  it('does everything at once with less motion', () => {
    const motion = new ScrapbookMotion();
    motion.show();
    motion.step(10, true);
    expect(motion.ready).toBe(true);
    motion.turnTo(guest(3), spreads, true, true);
    expect(motion.flight).toBeNull();
    motion.close();
    motion.step(10, true);
    expect(motion.isUp).toBe(false);
  });

  it('starts at the photos again the next time', () => {
    const motion = lyingOpen();
    motion.turnTo(guest(3), spreads, true, true);
    motion.close();
    motion.show();
    expect(motion.here).toEqual({ kind: 'photos', n: 0 });
  });
});
