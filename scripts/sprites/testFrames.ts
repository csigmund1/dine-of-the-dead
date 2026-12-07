/** Helpers for the sprite script tests: small images built from palette colours. */
import { createImage, fillRect, type Image, type Rgb } from './image.ts';
import type { SpriteSpec } from './manifest.ts';

export const PALETTE: Rgb[] = [
  { r: 20, g: 15, b: 26 },
  { r: 138, g: 170, b: 74 },
  { r: 224, g: 114, b: 40 },
];

export const CHARACTER: SpriteSpec = {
  kind: 'character',
  frame: { w: 32, h: 32 },
  anchor: { x: 16, y: 30 },
  figure: { w: [14, 16], h: [24, 28] },
  directions: ['se', 'ne'],
};

/** A 32×32 frame holding a solid w×h figure whose feet end at `feet`, centred on x=16. */
export function figure(w = 15, h = 26, feet = 30, color: Rgb = { r: 138, g: 170, b: 74 }): Image {
  const img = createImage(32, 32);
  fillRect(img, Math.floor(16 - w / 2), feet - h, w, h, { ...color, a: 255 });
  return img;
}

/** Frames named `<animation>-<direction>-<n>` for each animation and direction, all `frame()`. */
export function frameSet(
  counts: Record<string, number>,
  directions = ['se', 'ne'],
  frame = () => figure(),
) {
  const frames = new Map<string, Image>();
  for (const [animation, n] of Object.entries(counts)) {
    for (const dir of directions) {
      for (let i = 0; i < n; i++) frames.set(`${animation}-${dir}-${i}`, frame());
    }
  }
  return frames;
}
