import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createImage, getPixel, setPixel } from './image.ts';
import {
  colorKey,
  nearestColor,
  paletteSwatch,
  parsePalette,
  snapToPalette,
  toHex,
} from './palette.ts';
import { PALETTE } from './testFrames.ts';

describe('parsePalette', () => {
  it('reads one colour per line, with or without #, skipping blank lines', () => {
    expect(parsePalette('140f1a\n#8AAA4A\n\n')).toEqual([
      { r: 0x14, g: 0x0f, b: 0x1a },
      { r: 0x8a, g: 0xaa, b: 0x4a },
    ]);
  });

  it('rejects a malformed line', () => {
    expect(() => parsePalette('140f1a\nnope')).toThrow('nope');
  });

  it('the game palette has 24–32 distinct colours (docs/art-style.md)', () => {
    const palette = parsePalette(
      readFileSync(join(import.meta.dirname, '../../art/palette.hex'), 'utf8'),
    );
    expect(palette.length).toBeGreaterThanOrEqual(24);
    expect(palette.length).toBeLessThanOrEqual(32);
    expect(new Set(palette.map(colorKey)).size).toBe(palette.length);
  });
});

describe('nearestColor', () => {
  it('finds an exact match at distance 0', () => {
    expect(nearestColor(PALETTE, PALETTE[2]!)).toEqual({ color: PALETTE[2], distance: 0 });
  });

  it('picks the closest colour for an off-palette one', () => {
    expect(nearestColor(PALETTE, { r: 130, g: 175, b: 80 }).color).toBe(PALETTE[1]);
    expect(toHex(nearestColor(PALETTE, { r: 0, g: 0, b: 0 }).color)).toBe('#140f1a');
  });
});

describe('snapToPalette', () => {
  it('moves colours onto the palette, makes faint pixels transparent and the rest opaque', () => {
    const img = createImage(3, 1);
    setPixel(img, 0, 0, { r: 130, g: 175, b: 80, a: 255 });
    setPixel(img, 1, 0, { r: 224, g: 114, b: 40, a: 200 });
    setPixel(img, 2, 0, { r: 224, g: 114, b: 40, a: 60 });
    const { image, changed, worst } = snapToPalette(img, PALETTE);
    expect(getPixel(image, 0, 0)).toEqual({ ...PALETTE[1], a: 255 });
    expect(getPixel(image, 1, 0)).toEqual({ ...PALETTE[2], a: 255 });
    expect(getPixel(image, 2, 0).a).toBe(0);
    expect(changed).toBe(1);
    expect(worst).toBeGreaterThan(0);
  });
});

describe('paletteSwatch', () => {
  it('draws one square per colour, in order, left to right then down', () => {
    const img = paletteSwatch(PALETTE, 2, 4);
    expect([img.width, img.height]).toEqual([8, 8]);
    expect(getPixel(img, 5, 1)).toEqual({ ...PALETTE[1], a: 255 });
    expect(getPixel(img, 1, 5)).toEqual({ ...PALETTE[2], a: 255 });
    expect(getPixel(img, 5, 5).a).toBe(0);
  });
});
