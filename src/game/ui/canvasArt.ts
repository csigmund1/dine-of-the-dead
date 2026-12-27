import { contextOf } from './dom';
import type { Fill, Pixels } from './shelf/pixels';

/** Pictures made of other pictures, pixel for pixel. Nothing here is ever smoothed. */

/** Something that can be drawn: a loaded picture or one made here. */
export type Art = HTMLCanvasElement;

export const fillOn =
  (context: CanvasRenderingContext2D): Fill =>
  (x, y, w, h, color) => {
    if (w <= 0 || h <= 0) return;
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  };

/** A new picture, `w` by `h`. */
export function picture(
  w: number,
  h: number,
  paint: (context: CanvasRenderingContext2D, fill: Fill) => void,
): Art {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: Math.max(1, w), height: Math.max(1, h) });
  const context = contextOf(canvas);
  context.imageSmoothingEnabled = false;
  paint(context, fillOn(context));
  return canvas;
}

export async function loadPicture(url: string): Promise<Art> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return picture(image.width, image.height, (context) => context.drawImage(image, 0, 0));
}

/** Pictures by name, all loaded at once. */
export async function loadPictures<K extends string>(
  names: readonly K[],
  urlOf: (name: K) => string,
): Promise<Record<K, Art>> {
  const loaded = await Promise.all(
    names.map(async (name) => [name, await loadPicture(urlOf(name))] as const),
  );
  return Object.fromEntries(loaded) as Record<K, Art>;
}

/** A picture's colours, or those of a part of it. */
export function pixelsOf(
  source: Art,
  { x, y, w, h } = { x: 0, y: 0, w: source.width, h: source.height },
): Pixels {
  const { data } = contextOf(source).getImageData(x, y, w, h);
  return Array.from({ length: h }, (_, row) =>
    Array.from({ length: w }, (_, column) => {
      const [r = 0, g = 0, b = 0, a = 0] = data.subarray(4 * (row * w + column));
      return a ? `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}` : null;
    }),
  );
}

/** The picture without its see-through border. */
export function trimmed(source: Art): Art {
  const rows = pixelsOf(source).map((row) => row.map(Boolean));
  const columns = rows[0]?.map((_, x) => rows.some((row) => row[x])) ?? [];
  const filled = rows.map((row) => row.some(Boolean));
  const [left, top] = [columns.indexOf(true), filled.indexOf(true)];
  const w = columns.lastIndexOf(true) - left + 1;
  const h = filled.lastIndexOf(true) - top + 1;
  return picture(w, h, (context) => context.drawImage(source, -left, -top));
}

/** The picture's shape in one colour. */
export const silhouette = (source: Art, color: string): Art =>
  picture(source.width, source.height, (context, fill) => {
    context.drawImage(source, 0, 0);
    context.globalCompositeOperation = 'source-in';
    fill(0, 0, source.width, source.height, color);
  });

export const mirrored = (source: Art): Art =>
  picture(source.width, source.height, (context) => {
    context.translate(source.width, 0);
    context.scale(-1, 1);
    context.drawImage(source, 0, 0);
  });

/**
 * A picture `w` by `h` whose column i and row j are the source's `column(i)` and `row(j)`: how art
 * is brought to another size by repeating its plain parts instead of stretching it.
 */
export function resized(
  source: Art,
  w: number,
  h: number,
  column: (i: number) => number,
  row: (j: number) => number,
): Art {
  const wide = picture(w, source.height, (context) => {
    for (let i = 0; i < w; i++)
      context.drawImage(source, column(i), 0, 1, source.height, i, 0, 1, source.height);
  });
  return picture(w, h, (context) => {
    for (let j = 0; j < h; j++) context.drawImage(wide, 0, row(j), w, 1, 0, j, w, 1);
  });
}

/** Steps through `length` pixels from `from` and back again, for ever: a repeat without a seam. */
export function toAndFro(step: number, from: number, length: number): number {
  const k = ((step % (2 * length)) + 2 * length) % (2 * length);
  return from + (k < length ? k : 2 * length - 1 - k);
}

/** A canvas made as large as the window's picture, one of its pixels `scale` wide, and wiped. */
export function wiped(
  canvas: HTMLCanvasElement,
  { screen, scale }: { screen: { w: number; h: number }; scale: number },
): CanvasRenderingContext2D {
  const { w, h } = screen;
  if (canvas.width !== w || canvas.height !== h) {
    Object.assign(canvas, { width: w, height: h });
    Object.assign(canvas.style, { width: `${w * scale}px`, height: `${h * scale}px` });
  }
  const context = contextOf(canvas);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, w, h);
  return context;
}
