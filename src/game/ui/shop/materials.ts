import { picture, resized, silhouette, toAndFro, type Art } from '../canvasArt';
import { INK, PAPER, type Fill, type Rect } from '../shelf/pixels';
import { WOOD } from '../shelf/wood';

/** What the shop is made of: wood, wallpaper, paper, the lamp, and how things stand and hang. */

/** A small steady random number, from 0 to 1. */
export function noise(a: number, b = 0): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** A picture given pixel by pixel; null is see-through. */
export function pixelPicture(
  w: number,
  h: number,
  colorAt: (x: number, y: number) => string | null,
): Art {
  const image = new ImageData(w, h);
  const words = new Uint32Array(image.data.buffer);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const color = colorAt(x, y);
      if (!color) continue;
      const n = parseInt(color.slice(1), 16);
      words[y * w + x] = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
    }
  return picture(w, h, (context) => context.putImageData(image, 0, 0));
}

/** A board seen from slightly above: `depth` rows of top that end at `y`, then its front. */
export function drawBoard(
  fill: Fill,
  { x, y, w }: { x: number; y: number; w: number },
  depth: number,
  front: number,
): void {
  const top = y - depth;
  fill(x - 1, top - 1, w + 2, depth + front + 2, INK);
  fill(x, top, w, depth, WOOD.top);
  fill(x, top, w, 2, WOOD.face);
  for (let row = 4; row < depth - 1; row += 4)
    for (let i = 0; i < w;) {
      const length = 6 + Math.floor(noise(i, row) * 26);
      const gap = 8 + Math.floor(noise(row, i) * 30);
      const dy = Math.floor(noise(i + row) * 2);
      const color = noise(i, 9) > 0.7 ? WOOD.lip : WOOD.face;
      if (i + length < w) fill(x + i, top + row + dy, length, 1, color);
      i += length + gap;
    }
  fill(x, y, w, front, WOOD.face);
  fill(x, y, w, 1, WOOD.lip);
  fill(x, y + front - 1, w, 1, WOOD.dark);
  if (front <= 3) return;
  for (let i = 4; i < w - 16; i += 22 + Math.floor(noise(i) * 20)) {
    const dy = 2 + Math.floor(noise(i, 3) * (front - 4));
    fill(x + i, y + dy, 7 + Math.floor(noise(i, 1) * 8), 1, WOOD.dark);
  }
}

/** The front of the counter: upright painted boards. */
export function drawCounterFront(fill: Fill, { x, y, w, h }: Rect): void {
  fill(x, y, w, h, '#47304f');
  for (let i = 0; i < w; i += 18) {
    fill(x + i, y, 1, h, INK);
    fill(x + i + 1, y, 1, h, '#6b4473');
    fill(x + i + 17, y, 1, h, '#2a1f33');
  }
  fill(x, y, w, 3, '#2a1f33');
}

/** Striped wallpaper in three rings of light round `light`: the line between stripes, and both. */
const WALLPAPER = [
  ['#2a1f33', '#47304f', '#54203f'],
  ['#191c37', '#2a1f33', '#272f3b'],
  ['#0e0b14', '#191c37', '#1d1b1f'],
] as const;
export const wallpaper = (w: number, h: number, light: { x: number; y: number }): Art =>
  pixelPicture(w, h, (x, y) => {
    const dither = (((x * 2 + y * 3) % 5) - 2) * 0.0192;
    const far = Math.hypot(x - light.x, (y - light.y) * 1.15) / 150 + dither;
    const [line, one, other] = WALLPAPER[far < 0.42 ? 0 : far < 0.86 ? 1 : 2];
    const stripe = x % 12;
    if (stripe === 0) return line;
    return stripe < 6 ? one : other;
  });

export function drawLamp(fill: Fill, x: number, y: number): void {
  fill(x, 0, 1, y, INK);
  fill(x - 3, y - 2, 7, 3, INK);
  fill(x - 2, y - 1, 5, 2, '#4c545d');
  for (let i = 0; i < 9; i++) {
    fill(x - 5 - i, y + i + 1, 11 + 2 * i, 1, INK);
    fill(x - 4 - i, y + i + 1, 9 + 2 * i, 1, i < 2 ? '#8aaa4a' : '#35552f');
    fill(x - 3 - i, y + i + 1, 3, 1, '#5a7f3a');
  }
  fill(x - 14, y + 10, 29, 1, INK);
  fill(x - 6, y + 10, 13, 3, '#fde3a0');
  fill(x - 4, y + 13, 9, 1, '#f5a947');
}

/** A sheet of paper or a card, with its line outside `rect`. */
export function drawPaper(fill: Fill, { x, y, w, h }: Rect, color = PAPER): void {
  fill(x, y - 1, w, h + 2, INK);
  fill(x - 1, y, w + 2, h, INK);
  fill(x, y, w, h, color);
  for (let i = 0; i < (w * h) / 260; i++) {
    const [dx, dy] = [Math.floor(noise(i, w) * (w - 6)), Math.floor(noise(h, i) * (h - 4))];
    fill(x + 2 + dx, y + 2 + dy, 1 + Math.floor(noise(i) * 3), 1, '#d3c1ad');
  }
  fill(x, y + h - 2, w, 2, '#d3c1ad');
  fill(x + w - 1, y, 1, h, '#d3c1ad');
  fill(x, y, 1, 2, '#a7a5a3');
  fill(x + w - 3, y + h - 1, 3, 1, INK);
  fill(x + w - 1, y + h - 3, 1, 2, INK);
}

const shadows = new WeakMap<Art, Art>();
/** The lowest rows of a picture, as its shadow on wood. */
function shadowOf(art: Art): Art {
  const kept = shadows.get(art);
  if (kept) return kept;
  const h = Math.min(13, art.height);
  const all = silhouette(art, WOOD.dark);
  const shadow = picture(art.width, h, (context) => context.drawImage(all, 0, h - art.height));
  shadows.set(art, shadow);
  return shadow;
}
/** Stands a picture on wood, its corner at `x`, `y`, with its shadow under it. */
export function drawStanding(
  context: CanvasRenderingContext2D,
  art: Art,
  x: number,
  y: number,
): void {
  const shadow = shadowOf(art);
  const foot = y + art.height - shadow.height + 1;
  context.drawImage(shadow, x + 2, foot);
  context.drawImage(shadow, x + 1, foot);
  context.drawImage(art, x, y);
}

/** Hangs a picture on the wall, with its shadow on the paper. */
export function drawHung(
  context: CanvasRenderingContext2D,
  fill: Fill,
  art: Art,
  x: number,
  y: number,
): void {
  context.globalAlpha = 0.5;
  fill(x + 3, y + 3, art.width, art.height, INK);
  context.globalAlpha = 1;
  context.drawImage(art, x, y);
}

/** A framed picture at another size: `edge` pixels at each side stay, its plain middle repeats. */
export function framed(art: Art, w: number, h: number, edge: number): Art {
  const from = (size: number, own: number) => (i: number) => {
    if (i < edge) return i;
    return i >= size - edge ? own - (size - i) : toAndFro(i - edge, edge, own - 2 * edge);
  };
  return resized(art, w, h, from(w, art.width), from(h, art.height));
}
