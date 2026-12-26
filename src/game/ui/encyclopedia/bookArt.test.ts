import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPixel, readPng } from '../../../../scripts/sprites/image';
import { along, MOUNTS, windowIn } from './bookArt';

const artOf = (name: string) =>
  readPng(join(import.meta.dirname, '../../../../art/final/encyclopedia', `${name}.png`));

describe('the photo mounts', () => {
  it.each(Object.values(MOUNTS))('$image is see-through only in its window', (mount) => {
    const art = artOf(mount.image);
    expect([art.width, art.height]).toEqual([mount.w, mount.h]);
    const { x, y, w, h } = mount.window;
    for (let j = 0; j < art.height; j++)
      for (let i = 0; i < art.width; i++) {
        const isInside = i >= x && i < x + w && j >= y && j < y + h;
        expect(getPixel(art, i, j).a === 0, `${i},${j}`).toBe(isInside);
      }
  });

  it('keep their borders when the card is another size', () => {
    const card = { x: 10, y: 20, w: 62, h: 50 };
    expect(windowIn('small', card, 14)).toEqual({ x: 16, y: 25, w: 50, h: 31 });
  });
});

describe('along', () => {
  const all = (length: number) => Array.from({ length }, (_, i) => along(length, 10, 6, 3, 4)(i));

  it('leaves the picture as it is at its own length', () => {
    expect(all(10)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it('leaves rows out of a shorter one', () => {
    expect(all(7)).toEqual([0, 1, 2, 3, 7, 8, 9]);
  });
  it('repeats the plain band there and back in a longer one, and keeps both ends', () => {
    expect(all(17)).toEqual([0, 1, 2, 3, 4, 5, 5, 4, 3, 3, 4, 5, 5, 6, 7, 8, 9]);
  });
});
