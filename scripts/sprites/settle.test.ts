import { describe, expect, it } from 'vitest';
import { createImage, setPixel, type Image } from './image.ts';
import { findPart, flashes, lagBehind } from './settle.ts';

/** A picture with these pixels: [x, y, grey value]. */
function picture(...pixels: Array<[number, number, number]>): Image {
  const img = createImage(12, 12);
  for (const [x, y, v] of pixels) setPixel(img, x, y, { r: v, g: v, b: v, a: 255 });
  return img;
}

describe('settling an animation', () => {
  it('finds where a part went', () => {
    const part = picture([4, 4, 10], [5, 4, 20], [4, 5, 30]);
    expect(findPart(part, picture([6, 3, 10], [7, 3, 20], [6, 4, 30], [0, 0, 9]))).toEqual([2, -1]);
    expect(findPart(part, part)).toEqual([0, 0]);
  });

  it('lags a frame behind, by at most 1 px', () => {
    expect(
      lagBehind([
        [0, 0],
        [0, 4],
        [0, 4],
      ]),
    ).toEqual([
      [0, 1],
      [0, 3],
      [0, 4],
    ]);
  });

  it('finds a colour that flashes for one frame, also on a moving part', () => {
    const frames = [
      picture([3, 3, 50]),
      picture([3, 4, 90]),
      picture([3, 3, 50]),
      picture([3, 3, 50]),
    ];
    const path: Array<[number, number]> = [
      [0, 0],
      [0, 1],
      [0, 0],
      [0, 0],
    ];
    expect(flashes(frames, path, [0, 8])).toEqual([[], [[3, 4, '323232']], [], []]);
  });

  it('leaves a change that lasts two frames alone', () => {
    const [a, b] = [picture([3, 3, 50]), picture([3, 3, 90])];
    const still = [a, a, b, b].map((): [number, number] => [0, 0]);
    expect(flashes([a, a, b, b], still, [0, 8]).flat()).toEqual([]);
  });
});
