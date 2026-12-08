import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { blit, createImage, getPixel, opaqueBounds, readPng, setPixel, writePng } from './image.ts';

const RED = { r: 255, g: 0, b: 0, a: 255 };

describe('opaqueBounds', () => {
  it('is null for an empty image', () => {
    expect(opaqueBounds(createImage(4, 4))).toBeNull();
  });

  it('spans every pixel that is not fully transparent', () => {
    const img = createImage(8, 8);
    setPixel(img, 2, 5, RED);
    setPixel(img, 6, 1, { ...RED, a: 1 });
    expect(opaqueBounds(img)).toEqual({ x0: 2, y0: 1, x1: 6, y1: 5 });
  });
});

describe('blit', () => {
  it('copies an image into another at an offset', () => {
    const src = createImage(2, 2);
    setPixel(src, 1, 1, RED);
    const dest = createImage(5, 5);
    blit(src, dest, 3, 2);
    expect(getPixel(dest, 4, 3)).toEqual(RED);
    expect(opaqueBounds(dest)).toEqual({ x0: 4, y0: 3, x1: 4, y1: 3 });
  });
});

describe('PNG files', () => {
  it('write and read back the same pixels', () => {
    const img = createImage(3, 2);
    setPixel(img, 2, 1, RED);
    setPixel(img, 0, 0, { r: 1, g: 2, b: 3, a: 128 });
    const path = join(mkdtempSync(join(tmpdir(), 'sprites-')), 'x.png');
    writePng(path, img);
    expect(readPng(path)).toEqual(img);
  });
});
