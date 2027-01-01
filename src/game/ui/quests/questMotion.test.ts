import { describe, expect, it } from 'vitest';
import { QUEST_SIZES } from '../../../sim/quests';
import { createInitialState } from '../../../sim/state';
import { QuestMotion } from './questMotion';
import { questStatusOf } from './status';

const old = questStatusOf(createInitialState()).notices[0]!;
const OFF = { down: 300, up: 200 };

function opened(): QuestMotion {
  const motion = new QuestMotion();
  motion.show();
  motion.say([{ text: 'Hello' }]);
  run(motion, 1000);
  return motion;
}
const run = (motion: QuestMotion, ms: number): void => {
  for (let i = 0; i < ms; i += 10) motion.step(10, false);
};

describe('a sheet', () => {
  it('that is paid is stamped, drops off, and another is slapped on in its place', () => {
    const motion = opened();
    motion.leave('small', old, true);
    expect(motion.isStamped('small')).toBe(true);
    run(motion, 690);
    expect(motion.offset('small', OFF)).toBe(0);
    run(motion, 400);
    expect(motion.oldOn('small')).toBe(old);
    expect(motion.isStamped('small')).toBe(true); // it falls with its stamp on
    expect(motion.offset('small', OFF)).toBeGreaterThan(250);
    run(motion, 40);
    expect(motion.oldOn('small')).toBeNull();
    expect(motion.isStamped('small')).toBe(false);
    expect(motion.offset('small', OFF)).toBeLessThan(0);
    run(motion, 260);
    expect(motion.isStill('small')).toBe(true);
    expect(motion.offset('small', OFF)).toBe(0);
    expect(motion.isStill('medium')).toBe(true); // the others never moved
  });

  it('that is swapped drops off without a stamp', () => {
    const motion = opened();
    motion.leave('small', old, false);
    expect(motion.isStamped('small')).toBe(false);
    run(motion, 200);
    expect(motion.offset('small', OFF)).toBeGreaterThan(0);
  });

  it('goes up after the one before it when all three are put up', () => {
    const motion = opened();
    motion.putUpAll();
    run(motion, 200);
    const [small, medium, large] = QUEST_SIZES.map((size) => motion.offset(size, OFF));
    expect(small).toBeGreaterThan(medium!);
    expect(large).toBe(-OFF.up); // still out of sight
  });
});

describe('what Digby says', () => {
  it('is finished by a first press on Next; the second goes on', () => {
    const motion = opened();
    motion.say([{ text: 'A long line' }, { text: 'The end', endsTelling: true }]);
    expect(motion.untold).toBe(1);
    run(motion, 20);
    expect(motion.face).not.toBe('blink');
    expect(motion.next()).toBe(false);
    expect(motion.spoken).toBe('A long line'.length);
    expect(motion.next()).toBe(true);
    expect(motion.line?.text).toBe('The end');
    expect(motion.untold).toBe(0);
    run(motion, 1000);
    expect(motion.next()).toBe(false);
  });
});

it('with reduced motion everything is there at once', () => {
  const motion = new QuestMotion();
  motion.show();
  motion.say([{ text: 'Hello' }]);
  motion.leave('small', old, true);
  motion.step(10, true);
  expect(motion.isReady).toBe(true);
  expect(motion.spoken).toBe(5);
  expect(motion.isStill('small')).toBe(true);
  expect(motion.face).toBe('still');
});
