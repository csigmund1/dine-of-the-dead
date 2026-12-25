import { describe, expect, it } from 'vitest';
import { createImage, fillRect, setPixel, type Image } from './image.ts';
import { changedPixels, footprints, headFlicker, motionReport } from './motionReport.ts';
import { figure } from './testFrames.ts';

const RED = { r: 200, g: 0, b: 0, a: 255 };

/** A figure with a red face that starts at column x. */
const faced = (feet: number, x = 14): Image => {
  const img = figure(15, 26, feet);
  fillRect(img, x, feet - 22, 3, 3, RED);
  return img;
};

describe('headFlicker', () => {
  it('ignores a head that only moves', () => {
    expect(headFlicker(faced(30), faced(28))).toBe(0);
  });
  it('counts a face that is redrawn', () => {
    expect(headFlicker(faced(30), figure(15, 26, 30))).toBe(9);
  });
});

it('finds each planted foot', () => {
  const img = createImage(32, 32);
  fillRect(img, 4, 28, 5, 2, RED);
  fillRect(img, 20, 27, 4, 3, RED);
  setPixel(img, 12, 20, RED); // off the floor
  expect(footprints(img, 30)).toEqual([
    [4, 8],
    [20, 23],
  ]);
});

describe('motionReport', () => {
  it('warns when the last frame repeats the first', () => {
    const frames = [figure(15, 26), figure(15, 24), figure(15, 20), figure(15, 26)];
    expect(changedPixels(frames[0]!, frames[3]!)).toBe(0);
    expect(motionReport(frames, 30).warnings.join()).toContain('the loop stalls');
  });
  it('warns when the loop jumps back', () => {
    const frames = [26, 25, 24, 23, 22, 21].map((h) => figure(15, h));
    expect(motionReport(frames, 30).warnings.join()).toContain('the loop jumps');
  });
});
