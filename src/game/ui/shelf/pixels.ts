/**
 * Pixel pictures for the HUD's shelves, as rows of colours (null is see-through), and how to paint
 * them. All sizes are HUD pixels. Nothing here needs a browser, so it can be tested pixel by pixel.
 */
export type Fill = (x: number, y: number, w: number, h: number, color: string) => void;
export type Pixels = readonly (readonly (string | null)[])[];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const INK = '#0e0b14';
export const PAPER = '#e8e4d7';
/** Focus, and the bell while it brings a rush. */
export const GOLD = '#fde3a0';

export const widthOf = (pixels: Pixels): number => pixels[0]?.length ?? 0;
const at = (pixels: Pixels, x: number, y: number): string | null => pixels[y]?.[x] ?? null;

/** Builds a picture by painting rectangles; null rubs out. */
export function draw(
  w: number,
  h: number,
  paint: (fill: (x: number, y: number, w: number, h: number, color: string | null) => void) => void,
): Pixels {
  const rows = Array.from({ length: h }, () => new Array<string | null>(w).fill(null));
  paint((x, y, fw, fh, color) => {
    for (const row of rows.slice(Math.max(0, y), Math.max(0, y + fh)))
      row.fill(color, Math.max(0, x), Math.max(0, x + fw));
  });
  return rows;
}

export function drawPixels(fill: Fill, pixels: Pixels, x: number, y: number): void {
  pixels.forEach((row, j) =>
    row.forEach((color, i) => {
      if (color) fill(x + i, y + j, 1, 1, color);
    }),
  );
}

/** The picture with a 1 px line round it, so 2 px wider and taller. */
export function outlined(pixels: Pixels, color = INK): Pixels {
  const w = widthOf(pixels) + 2;
  return Array.from({ length: pixels.length + 2 }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const [i, j] = [x - 1, y - 1];
      const own = at(pixels, i, j);
      if (own) return own;
      const touches =
        at(pixels, i - 1, j) ??
        at(pixels, i + 1, j) ??
        at(pixels, i, j - 1) ??
        at(pixels, i, j + 1);
      return touches ? color : null;
    }),
  );
}

/** Takes the outline off finished art, so it can go back on in another colour. Undoes `outlined`. */
export function withoutOutline(pixels: Pixels): Pixels {
  const inner = pixels.map((row, y) =>
    row.map((color, x) => {
      const onEdge =
        !at(pixels, x - 1, y) ||
        !at(pixels, x + 1, y) ||
        !at(pixels, x, y - 1) ||
        !at(pixels, x, y + 1);
      return color === INK && onEdge ? null : color;
    }),
  );
  return inner.slice(1, -1).map((row) => row.slice(1, -1));
}

const GRAYS = [
  '#0e0b14',
  '#1d1b1f',
  '#3a3632',
  '#41454d',
  '#595347',
  '#667077',
  '#888373',
] as const;

function brightness(color: string): number {
  const n = parseInt(color.slice(1), 16);
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
}

/** The picture in darker grays from the palette: a button that can't be used now. */
export function grayed(pixels: Pixels): Pixels {
  const gray = (color: string): string => {
    const target = brightness(color) * 0.62;
    const off = (g: string) => Math.abs(brightness(g) - target);
    return GRAYS.reduce<string>((best, g) => (off(g) < off(best) ? g : best), GRAYS[0]);
  };
  return pixels.map((row) => row.map((color) => color && gray(color)));
}

/** What a picture stands on: its lowest pixel in each column that comes near the ground. */
export interface Feet {
  /** The row of its very lowest pixel. */
  floor: number;
  columns: readonly { x: number; y: number }[];
}

export function feetOf(pixels: Pixels): Feet {
  const lowest = Array.from({ length: widthOf(pixels) }, (_, x) => {
    let y = pixels.length - 1;
    while (y >= 0 && !at(pixels, x, y)) y--;
    return { x, y };
  });
  const floor = Math.max(...lowest.map(({ y }) => y));
  return { floor, columns: lowest.filter(({ y }) => y >= 0 && y >= floor - 5) };
}
