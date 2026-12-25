/**
 * Takes the noise out of an animation without taking the movement out: measures how a part moves
 * through the original frames, and removes pixels that flash for a single frame.
 */
import { createImage, getPixel, setPixel, type Image } from './image.ts';
import { colorKey, toHex } from './palette.ts';

export type Offset = [dx: number, dy: number];
export type Dot = [x: number, y: number, hex: string];
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The palette's outline black, #0e0b14. */
const OUTLINE = 0x0e0b14;
/** How far a part may be from where it is in the frame it was cut from, in px. */
const REACH = 6;

/** A pixel as one number, -1 when transparent or outside. */
function at(img: Image, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return -1;
  const c = getPixel(img, x, y);
  return c.a === 0 ? -1 : colorKey(c);
}

/** Only the pixels of `img` inside the boxes. */
export function cutOut(img: Image, boxes: Box[]): Image {
  const out = createImage(img.width, img.height);
  for (const box of boxes)
    for (let y = box.y0; y <= Math.min(box.y1, img.height - 1); y++)
      for (let x = box.x0; x <= Math.min(box.x1, img.width - 1); x++)
        setPixel(out, x, y, getPixel(img, x, y));
  return out;
}

/** Where `part` is in `frame`: the shift at which most of its pixels agree, the smallest if several do. */
export function findPart(part: Image, frame: Image): Offset {
  const pixels: Array<[number, number, number]> = [];
  for (let y = 0; y < part.height; y++)
    for (let x = 0; x < part.width; x++) {
      const c = at(part, x, y);
      if (c >= 0) pixels.push([x, y, c]);
    }
  let best: Offset = [0, 0];
  let most = -1;
  for (let dy = -REACH; dy <= REACH; dy++)
    for (let dx = -REACH; dx <= REACH; dx++) {
      let n = 0;
      for (const [x, y, c] of pixels) if (at(frame, x + dx, y + dy) === c) n++;
      const closer = Math.abs(dx) + Math.abs(dy) < Math.abs(best[0]) + Math.abs(best[1]);
      if (n > most || (n === most && closer)) [best, most] = [[dx, dy], n];
    }
  return best;
}

/** The same path one frame late, never more than 1 px behind: for hair, cloth and other loose parts. */
export function lagBehind(path: Offset[]): Offset[] {
  const near = (value: number, target: number) => Math.max(target - 1, Math.min(target + 1, value));
  return path.map(([x, y], n) => {
    const [px, py] = path.at(n - 1) ?? [x, y];
    return [near(px, x), near(py, y)];
  });
}

/**
 * Per frame, the pixels in rows `y0` to `y1` that show one colour for a single frame, between two
 * frames that agree on another, once the part's movement (`path`) is taken out. Anything that
 * lasts two frames is movement and stays. Outline pixels are left alone: an arm that moves on its
 * own by 1 px would get a double outline.
 */
export function flashes(frames: Image[], path: Offset[], [y0, y1]: [number, number]): Dot[][] {
  return frames.map((frame, n) => {
    const count = frames.length;
    const others = [(n + count - 1) % count, (n + 1) % count].map((i) => ({
      img: frames[i] ?? frame,
      by: path[i] ?? [0, 0],
    }));
    const [dx, dy] = path[n] ?? [0, 0];
    const dots: Dot[] = [];
    for (let y = y0; y <= y1; y++)
      for (let x = 0; x < frame.width; x++) {
        const now = at(frame, x + dx, y + dy);
        const [before, after] = others.map(({ img, by }) => at(img, x + by[0], y + by[1]));
        if (now < 0 || before === undefined || before < 0) continue;
        if (before !== after || before === now || before === OUTLINE || now === OUTLINE) continue;
        const hex = toHex({ r: before >> 16, g: (before >> 8) & 255, b: before & 255 }).slice(1);
        dots.push([x + dx, y + dy, hex]);
      }
    return dots;
  });
}
