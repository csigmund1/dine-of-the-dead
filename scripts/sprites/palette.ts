/** The game's fixed palette (art/palette.hex) and snapping images onto it. */
import { createImage, fillRect, getPixel, setPixel, type Image, type Rgb } from './image.ts';

/** Pixels at or above this alpha become opaque when snapped; the rest become transparent. */
const ALPHA_CUTOFF = 128;

/** Parses a .hex palette: one `rrggbb` per line (an optional leading # is allowed). */
export function parsePalette(text: string): Rgb[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => {
      const hex = line.replace(/^#/, '');
      if (!/^[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`Bad palette colour: "${line}"`);
      const n = parseInt(hex, 16);
      return { r: n >> 16, g: (n >> 8) & 0xff, b: n & 0xff };
    });
}

export function toHex(c: Rgb): string {
  return '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Perceptual colour distance ("redmean"), cheap and good enough to pick the nearest colour. */
function colorDistance(a: Rgb, b: Rgb): number {
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db);
}

export function nearestColor(palette: Rgb[], c: Rgb): { color: Rgb; distance: number } {
  let best: { color: Rgb; distance: number } = { color: { r: 0, g: 0, b: 0 }, distance: Infinity };
  for (const p of palette) {
    const distance = colorDistance(p, c);
    if (distance < best.distance) best = { color: p, distance };
  }
  return best;
}

/** A Set key for exact colour lookups. */
export function colorKey(c: Rgb): number {
  return (c.r << 16) | (c.g << 8) | c.b;
}

export interface SnapResult {
  image: Image;
  /** Opaque pixels whose colour changed. */
  changed: number;
  /** The largest colour distance any pixel moved. */
  worst: number;
}

/**
 * Snaps every pixel onto the palette: nearly transparent pixels become fully transparent, the
 * rest fully opaque in the nearest palette colour.
 */
export function snapToPalette(img: Image, palette: Rgb[]): SnapResult {
  const out = createImage(img.width, img.height);
  let changed = 0;
  let worst = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const px = getPixel(img, x, y);
      if (px.a < ALPHA_CUTOFF) continue;
      const { color, distance } = nearestColor(palette, px);
      if (distance > 0) changed++;
      worst = Math.max(worst, distance);
      setPixel(out, x, y, { ...color, a: 255 });
    }
  }
  return { image: out, changed, worst };
}

/** A strip of palette swatches, `columns` per row, each `cell` px square. */
export function paletteSwatch(palette: Rgb[], columns = 8, cell = 8): Image {
  const rows = Math.ceil(palette.length / columns);
  const img = createImage(columns * cell, rows * cell);
  palette.forEach((c, i) =>
    fillRect(img, (i % columns) * cell, Math.floor(i / columns) * cell, cell, cell, {
      ...c,
      a: 255,
    }),
  );
  return img;
}
