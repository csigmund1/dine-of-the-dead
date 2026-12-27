import { describe, expect, it } from 'vitest';
import { ShopMotion, STAMP_MS } from './shopMotion';

const run = (motion: ShopMotion, ms: number, coins = 100, still = false) => {
  for (let t = 0; t < ms; t += 10) motion.step(10, coins, still);
};
function opened(): ShopMotion {
  const motion = new ShopMotion();
  motion.show(100);
  run(motion, 1000);
  return motion;
}

describe('the way into the shop', () => {
  it('is through the doors, and nothing can be used until you are inside', () => {
    const motion = new ShopMotion();
    motion.show(100);
    expect(motion.way).toBe('doors');
    run(motion, 500);
    expect(motion.ready).toBe(false);
    run(motion, 500);
    expect(motion.ready).toBe(true);
  });

  it('a press walks straight in', () => {
    const motion = new ShopMotion();
    motion.show(100);
    motion.hurry();
    expect(motion.ready).toBe(true);
  });

  it('skips the doors for 20 seconds after buying, and only then', () => {
    const motion = opened();
    motion.close();
    run(motion, 1000);
    motion.show(100);
    expect(motion.way).toBe('doors');
    motion.hurry();
    motion.sell('chair-grimy');
    run(motion, STAMP_MS);
    motion.close();
    run(motion, 15_000);
    motion.show(80);
    expect(motion.way).toBe('slide');
    motion.close();
    run(motion, 5_000);
    motion.show(80);
    expect(motion.way).toBe('doors');
  });

  it('slides away when it closes', () => {
    const motion = opened();
    motion.close();
    expect(motion.isOpen).toBe(false);
    run(motion, 100);
    expect(motion.shown).toBeGreaterThan(0);
    run(motion, 400);
    expect(motion.shown).toBe(0);
  });
});

describe('at the counter', () => {
  it('a sheet stays drawn while it slides away, and can only be used when it has landed', () => {
    const motion = opened();
    motion.open('kitchen');
    expect(motion.sheetReady).toBe(false);
    run(motion, 400);
    expect(motion.sheetReady).toBe(true);
    motion.backToCounter();
    run(motion, 100);
    expect(motion.drawnSheet).toBe('kitchen');
    run(motion, 400);
    expect(motion.drawnSheet).toBeNull();
    expect(motion.words).toBe('Anything else?');
  });

  it('another part of the catalogue opens where the last one lies', () => {
    const motion = opened();
    motion.open('kitchen');
    run(motion, 400);
    motion.open('seats');
    expect(motion.sheetAt).toBe(1);
  });

  it('the stamp stays up before the shop closes, and nothing more can be bought meanwhile', () => {
    const motion = opened();
    motion.sell('stove-grimy');
    expect(motion.ready).toBe(false);
    run(motion, STAMP_MS - 100);
    expect(motion.isDoneSelling).toBe(false);
    run(motion, 100);
    expect(motion.isDoneSelling).toBe(true);
  });

  it('coins count down to what is left', () => {
    const motion = opened();
    run(motion, 50, 40);
    expect(motion.coins).toBeGreaterThan(40);
    run(motion, 1000, 40);
    expect(motion.coins).toBe(40);
  });
});

describe('the merchant', () => {
  it('moves his mouth until he has said it all, then only blinks', () => {
    const motion = opened();
    motion.say('Sold. It will outlive you.');
    const faces = new Set<string>();
    for (let t = 0; t < 400; t += 10) {
      run(motion, 10);
      faces.add(motion.face);
    }
    expect(faces).toContain('talk');
    run(motion, 1000);
    faces.clear();
    for (let t = 0; t < 9000; t += 10) {
      run(motion, 10);
      faces.add(motion.face);
    }
    expect([...faces].sort()).toEqual(['blink', 'still']);
  });

  it('does not start over when only the coins he speaks of change', () => {
    const motion = opened();
    motion.say('You are 120 short.');
    run(motion, 1000);
    motion.reword('You are 90 short.');
    expect(motion.spoken).toBe('You are 90 short.'.length);
  });
});

it('with less motion everything is there at once', () => {
  const motion = new ShopMotion();
  motion.show(100);
  motion.step(10, 100, true);
  expect(motion.ready).toBe(true);
  expect(motion.spoken).toBe(motion.words.length);
  motion.open('floor');
  motion.step(10, 100, true);
  expect(motion.sheetReady).toBe(true);
  motion.sell('floor');
  motion.step(10, 40, true);
  expect(motion.isDoneSelling).toBe(true);
  expect(motion.coins).toBe(40);
});
