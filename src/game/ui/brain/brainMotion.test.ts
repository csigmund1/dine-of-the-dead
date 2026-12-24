import { describe, expect, it } from 'vitest';
import { STEM, type LinkEnd, type NodeId } from '../../../sim/skillNodes';
import { between, BrainMotion, hasLanded } from './brainMotion';
import { brainLayout, lobeView, showsCells, wholeView } from './camera';

const layout = brainLayout(1280, 720);
const owned: NodeId[] = ['kitchen-1', 'kitchen-2', 'kitchen-3'];

function opened({ still = false } = {}) {
  const motion = new BrainMotion();
  motion.show(layout);
  const run = (ms: number, wantsLabel = false) => {
    for (let t = 0; t < ms; t += 10) motion.step(10, layout, { owned, wantsLabel, still });
  };
  return { motion, run };
}

describe('the brain screen in motion', () => {
  it('opens on the whole brain, then its nerves grow', () => {
    const { motion, run } = opened();
    run(600);
    expect(motion.ready).toBe(false);
    expect(motion.grown).toBe(0);
    run(700);
    expect(motion.ready).toBe(true);
    run(1000);
    expect(motion.grown).toBeGreaterThan(12);
    expect(motion.camera).toEqual(wholeView(layout));
    motion.close();
    run(800);
    expect(motion.shown).toBe(0);
  });

  it('glides into a lobe and back', () => {
    const { motion, run } = opened();
    run(1500);
    motion.goToLobe(layout, 'dining');
    run(300);
    expect(motion.camera.zoom).toBeGreaterThan(layout.whole);
    expect(motion.camera.zoom).toBeLessThan(layout.part);
    run(400);
    expect(motion.camera).toEqual(lobeView(layout, 'dining'));
    motion.goToWhole(layout);
    run(700);
    expect(motion.camera).toEqual(wholeView(layout));
  });

  it('has the label all the way up at every zoom that shows cells, and gone at every other', () => {
    const { motion, run } = opened();
    run(1500);
    for (let i = 0; i <= 30; i++) {
      motion.jumpTo({ x: 0, y: 0, zoom: layout.whole + ((layout.part - layout.whole) * i) / 30 });
      run(200);
      expect(motion.label).toBe(showsCells(layout, motion.camera) ? 1 : 0);
    }
    motion.jumpTo(wholeView(layout));
    run(200, true);
    expect(motion.label).toBe(1); // it has something to say
  });

  it('strikes all the way from the stem for a big node, and from close by for a small one', () => {
    const { motion, run } = opened();
    const has = new Set<LinkEnd>([STEM, ...owned]);
    motion.strikeAt('kitchen-4', has);
    expect(motion.strike?.path).toEqual(['kitchen-2', 'kitchen-3', 'kitchen-4']);
    run(200);
    expect(hasLanded(motion.strike!)).toBe(false);
    run(100);
    expect(hasLanded(motion.strike!)).toBe(true);
    run(800);
    expect(motion.strike).toBeNull();
    const way: NodeId[] = [...owned, 'kitchen-4', 'kitchen-left', 'kitchen-7', 'kitchen-8'];
    motion.strikeAt('kitchen-big', new Set<LinkEnd>([STEM, ...way]));
    expect(motion.strike?.path).toEqual([STEM, ...way, 'kitchen-big']);
  });

  it('thinks now and then', () => {
    const { motion, run } = opened();
    run(2500);
    let thoughts = 0;
    for (let i = 0; i < 1000; i++) {
      const before = motion.thought;
      run(10);
      if (motion.thought && !before) thoughts++;
    }
    expect(thoughts).toBeGreaterThan(2);
    expect(thoughts).toBeLessThan(8);
  });

  it('makes every change at once when movement is reduced', () => {
    const { motion, run } = opened({ still: true });
    run(10);
    expect(motion.ready).toBe(true);
    motion.goToLobe(layout, 'street');
    motion.strikeAt('kitchen-4', new Set<LinkEnd>([STEM, ...owned]));
    run(10);
    expect(motion.camera).toEqual(lobeView(layout, 'street'));
    expect(motion.label).toBe(1);
    expect(motion.strike).toBeNull();
    run(5000);
    expect(motion.thought).toBeNull();
  });
});

it('a glide starts and ends where it should, and never swings out', () => {
  const [from, to] = [wholeView(layout), lobeView(layout, 'kitchen')];
  expect(between(from, to, 0).x).toBeCloseTo(from.x);
  expect(between(from, to, 1).x).toBeCloseTo(to.x);
  let last = from.x;
  for (let t = 0.1; t <= 1; t += 0.1) {
    const { x } = between(from, to, t);
    expect(x).toBeLessThanOrEqual(last);
    last = x;
  }
});
