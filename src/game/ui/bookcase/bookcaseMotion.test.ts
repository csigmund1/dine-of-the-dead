import { describe, expect, it } from 'vitest';
import { BookcaseMotion } from './bookcaseMotion';

const BOOKS = ['graveyardGrill', 'deadOfMorning', 'sweetRotSweets'] as const;
const run = (motion: BookcaseMotion, ms: number, still = false) => {
  for (let t = 0; t < ms; t += 10) motion.step(10, BOOKS, still);
};
function shown(): BookcaseMotion {
  const motion = new BookcaseMotion();
  motion.show();
  run(motion, 1200);
  return motion;
}
function opened(): BookcaseMotion {
  const motion = shown();
  motion.openBook();
  run(motion, 600);
  return motion;
}

describe('the bookcase', () => {
  it('grows, then the first book comes out by itself', () => {
    const motion = new BookcaseMotion();
    motion.show();
    run(motion, 200);
    expect(motion.grown).toBeGreaterThan(0.3);
    expect(motion.selected).toBeNull();
    run(motion, 1000);
    expect(motion.selected).toBe('graveyardGrill');
    expect(motion.ready).toBe(true);
  });

  it('brings out the book used last the next time', () => {
    const motion = shown();
    motion.pick('sweetRotSweets');
    run(motion, 800);
    motion.close();
    run(motion, 600);
    expect([motion.grown, motion.selected]).toEqual([0, null]);
    motion.show();
    run(motion, 1200);
    expect(motion.selected).toBe('sweetRotSweets');
  });

  it('puts one book away before the next is on the stand, however fast they are picked', () => {
    const motion = shown();
    for (const id of BOOKS) {
      motion.pick(id);
      run(motion, 60);
    }
    for (let t = 0; t < 900; t += 10) {
      motion.step(10, BOOKS, false);
      const out = BOOKS.map((id) => motion.outOf(id)).filter((p) => p > 0.6);
      expect(out.length).toBeLessThanOrEqual(1);
    }
    expect(BOOKS.map((id) => motion.outOf(id))).toEqual([0, 0, 1]);
  });

  it('opens a book only from the stand, and closes it before the case goes', () => {
    const motion = shown();
    motion.pick('deadOfMorning');
    motion.openBook();
    expect(motion.phase).toBe('case'); // still on its way
    run(motion, 800);
    motion.openBook();
    run(motion, 600);
    expect(motion.opened).toBe(1);
    motion.close();
    run(motion, 100);
    expect(motion.grown).toBe(1);
    run(motion, 1000);
    expect([motion.opened, motion.grown]).toEqual([0, 0]);
  });

  it('turns one page at a time and stops at either end', () => {
    const motion = opened();
    motion.turnPage(-1, 3, false);
    expect(motion.turn).toBeNull();
    for (let i = 0; i < 5; i++) motion.turnPage(1, 3, false); // faster than the pages
    run(motion, 700);
    expect(motion.spread).toBe(2);
    motion.turnPage(-1, 3, false);
    run(motion, 700);
    expect(motion.spread).toBe(1);
  });

  it('waits for the paper to come off before anything else is picked', () => {
    const motion = shown();
    motion.unwrap('graveyardGrill');
    motion.pick('deadOfMorning');
    expect(motion.selected).toBe('graveyardGrill');
    expect(motion.ready).toBe(false);
    run(motion, 1000);
    expect(motion.ready).toBe(true);
  });

  it('does everything at once when motion is reduced', () => {
    const motion = new BookcaseMotion();
    motion.show();
    for (let i = 0; i < 4; i++) motion.step(10, BOOKS, true);
    expect(motion.ready).toBe(true);
    motion.openBook();
    motion.step(10, BOOKS, true);
    motion.turnPage(1, 3, true);
    expect([motion.opened, motion.spread, motion.turn]).toEqual([1, 1, null]);
    motion.close();
    motion.step(10, BOOKS, true);
    motion.step(10, BOOKS, true);
    expect(motion.grown).toBe(0);
  });
});
