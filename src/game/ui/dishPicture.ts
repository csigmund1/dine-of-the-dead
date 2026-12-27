import { picture, pixelsOf, silhouette, type Art } from './canvasArt';
import { drawText } from './shelf/font';
import { PAPER, type Fill } from './shelf/pixels';

/** A dish on the page of a book: its picture, its shadow, and the cover over a secret one. */

const SIZE = 48;

/** A dish twice its size, or its shape in gray while it is not known. */
export function dishPicture(small: Art, known: boolean): Art {
  const dish = known ? small : silhouette(small, '#a7a5a3');
  return picture(SIZE, SIZE, (context) => context.drawImage(dish, 4, 4, 40, 40));
}

const widths = new WeakMap<Art, { left: number; right: number }>();

/** The shadow is centred under the whole dish, and shrinks as it hops. */
export function drawDishShadow(fill: Fill, dish: Art, x: number, y: number, lift: number): void {
  let span = widths.get(dish);
  if (!span) {
    const columns = pixelsOf(dish).flatMap((row) => row.flatMap((c, i) => (c ? [i] : [])));
    span = { left: Math.min(...columns), right: Math.max(...columns) + 1 };
    widths.set(dish, span);
  }
  const middle = x + (span.left + span.right) / 2;
  const reach = (span.right - span.left) / 2 + 2 - Math.round(lift / 2);
  drawPlateShadow(fill, middle, y, reach);
}

/** A soft shadow on paper, `reach` to either side. */
export function drawPlateShadow(fill: Fill, x: number, y: number, reach: number): void {
  drawOval(fill, x, y, reach, 3, '#d3c1ad');
  drawOval(fill, x, y, reach - 3, 2, '#957e54');
}

export function drawOval(
  fill: Fill,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
): void {
  for (let j = -ry; j <= ry; j++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2)));
    fill(x - half, y + j, 2 * half, 1, color);
  }
}

/** A secret dish has no picture yet: it is under a silver cover. */
export function drawCloche(fill: Fill, x: number, y: number, found: boolean): void {
  const metal = found ? '#8b9ab1' : '#a7a5a3';
  fill(x + 10, y + 36, 26, 3, found ? '#6c7992' : metal);
  for (const [half, down] of [
    [4, 0],
    [7, 2],
    [9, 5],
    [11, 9],
    [12, 14],
  ] as const)
    fill(x + 23 - half, y + 18 + down, 2 * half, 18 - down, metal);
  fill(x + 21, y + 15, 4, 3, metal);
  if (!found) drawText(fill, '?', x + 21, y + 25, PAPER);
}
