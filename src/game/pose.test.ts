import { describe, expect, it } from 'vitest';
import { choosePose, FIDGET_GAP_MS, fidgetGap, newFidgetTimer, type FidgetTimer } from './pose';

const FIDGET_MS = 1000;
/** A fixed "random" value: 0 gives the shortest gap between fidgets. */
const always = (value: number) => () => value;
/** One frame's pose with the shortest gap between fidgets. */
const step = (timer: FidgetTimer, walking: boolean, t: number) =>
  choosePose(timer, walking, t, FIDGET_MS, always(0));

describe('fidgetGap', () => {
  it('spans the gap range', () => {
    expect(fidgetGap(always(0))).toBe(FIDGET_GAP_MS.min);
    expect(fidgetGap(always(0.999999))).toBeCloseTo(FIDGET_GAP_MS.max, 0);
  });
});

describe('choosePose', () => {
  it('walks while walking, whatever the timer says', () => {
    const timer = newFidgetTimer();
    expect(step(timer, true, 0)).toBe('walk');
    expect(step(timer, true, 60_000)).toBe('walk');
  });

  it('stands still, fidgets once after the gap, then stands still again', () => {
    const timer = newFidgetTimer();
    const gap = FIDGET_GAP_MS.min;
    const pose = (t: number) => step(timer, false, t);
    expect(pose(0)).toBe('idle');
    expect(pose(gap - 1)).toBe('idle');
    expect(pose(gap)).toBe('fidget');
    expect(pose(gap + FIDGET_MS - 1)).toBe('fidget');
    expect(pose(gap + FIDGET_MS)).toBe('idle');
    // The next fidget comes a whole gap after this one ended.
    expect(pose(gap + FIDGET_MS + gap - 1)).toBe('idle');
    expect(pose(gap + FIDGET_MS + gap)).toBe('fidget');
  });

  it('restarts the wait when the figure stops walking', () => {
    const timer = newFidgetTimer();
    const gap = FIDGET_GAP_MS.min;
    step(timer, false, 0);
    step(timer, true, gap - 10); // walks just before the fidget
    expect(step(timer, false, gap)).toBe('idle');
    expect(step(timer, false, 2 * gap)).toBe('fidget');
  });

  it('cuts a fidget short when the figure starts walking', () => {
    const timer = newFidgetTimer();
    const gap = FIDGET_GAP_MS.min;
    step(timer, false, 0);
    expect(step(timer, false, gap)).toBe('fidget');
    expect(step(timer, true, gap + 10)).toBe('walk');
    expect(step(timer, false, gap + 20)).toBe('idle');
  });
});
