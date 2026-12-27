/** RGBA images for the sprite scripts: read, write, create and inspect pixels. */
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

export interface Image {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row by row. */
  data: Uint8Array;
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Rgba extends Rgb {
  a: number;
}

export function createImage(width: number, height: number): Image {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

export function getPixel(img: Image, x: number, y: number): Rgba {
  const i = (y * img.width + x) * 4;
  const [r = 0, g = 0, b = 0, a = 0] = img.data.subarray(i, i + 4);
  return { r, g, b, a };
}

export function setPixel(img: Image, x: number, y: number, c: Rgba): void {
  const i = (y * img.width + x) * 4;
  img.data.set([c.r, c.g, c.b, c.a], i);
}

export function fillRect(img: Image, x0: number, y0: number, w: number, h: number, c: Rgba): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) setPixel(img, x, y, c);
}

/** Copies all of `src` into `dest` with its top-left corner at (dx, dy). */
export function blit(src: Image, dest: Image, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y++) {
    const from = y * src.width * 4;
    dest.data.set(src.data.subarray(from, from + src.width * 4), ((dy + y) * dest.width + dx) * 4);
  }
}

/** Draws `src` over `dest` with its top-left corner at (dx, dy): transparent pixels leave `dest` as it was. */
export function stamp(src: Image, dest: Image, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      const c = getPixel(src, x, y);
      if (c.a > 0) setPixel(dest, dx + x, dy + y, c);
    }
}

/** The part of `img` inside `box` (inclusive pixel bounds, as opaqueBounds gives). */
export function crop(img: Image, box: { x0: number; y0: number; x1: number; y1: number }): Image {
  const w = box.x1 - box.x0 + 1;
  const out = createImage(w, box.y1 - box.y0 + 1);
  for (let y = 0; y < out.height; y++) {
    const from = ((box.y0 + y) * img.width + box.x0) * 4;
    out.data.set(img.data.subarray(from, from + w * 4), y * w * 4);
  }
  return out;
}

/**
 * The smallest box holding every pixel that is not fully transparent, looking only at rows from
 * `fromY` down, or null if there is none.
 */
export function opaqueBounds(
  img: Image,
  fromY = 0,
): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  for (let y = fromY; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

export function readPng(path: string): Image {
  const png = PNG.sync.read(readFileSync(path));
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
}

export function writePng(path: string, img: Image): void {
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(img.data);
  writeFileSync(path, PNG.sync.write(png));
}

/** The pixels that `belongs` accepts, in groups that touch (diagonally too). */
export function patches(
  img: Image,
  belongs: (x: number, y: number) => boolean,
): Array<Array<[x: number, y: number]>> {
  const seen = new Uint8Array(img.width * img.height);
  const add = (x: number, y: number, patch: Array<[number, number]>) => {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
    if (seen[y * img.width + x] || !belongs(x, y)) return;
    seen[y * img.width + x] = 1;
    patch.push([x, y]);
  };
  const found: Array<Array<[number, number]>> = [];
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const patch: Array<[number, number]> = [];
      add(x, y, patch);
      // the patch grows while it is walked through
      for (const [px, py] of patch)
        for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) add(px + dx, py + dy, patch);
      if (patch.length) found.push(patch);
    }
  return found;
}
