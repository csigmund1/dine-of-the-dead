/** Comparing two frames of the same size, for the gate. */
import type { Image } from './image.ts';
import { changedPixels } from './motionReport.ts';

/** `img` with only rows `from` up to `to`. */
export function rows(img: Image, from: number, to: number): Image {
  const w = img.width * 4;
  return { width: img.width, height: to - from, data: img.data.slice(from * w, to * w) };
}

/** Changed pixels between two frames, with a shift of up to `reach` px taken out. */
export function difference(a: Image, b: Image, reach: number): number {
  let best = Infinity;
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++) {
      const moved = { ...a, data: new Uint8Array(a.data.length) };
      for (let y = Math.max(0, dy); y < Math.min(a.height, a.height + dy); y++) {
        const w = (a.width - Math.abs(dx)) * 4;
        const source = ((y - dy) * a.width + Math.max(0, -dx)) * 4;
        moved.data.set(a.data.subarray(source, source + w), (y * a.width + Math.max(0, dx)) * 4);
      }
      best = Math.min(best, changedPixels(moved, b));
    }
  return best;
}

/** Only the figure's shape, so that taking out colour flicker does not count as lost movement. */
export function shape(img: Image): Image {
  const data = new Uint8Array(img.data.length);
  for (let i = 3; i < data.length; i += 4) data[i] = (img.data[i] ?? 0) > 0 ? 255 : 0;
  return { ...img, data };
}

/** Each frame with the next one; a looping animation also has its seam. */
export function neighbours<T>(frames: T[], loops: boolean): Array<[T, T]> {
  const pairs = frames.slice(1).map((frame, i): [T, T] => [frames[i] ?? frame, frame]);
  const [first] = frames;
  const last = frames.at(-1);
  if (loops && frames.length > 1 && first !== undefined && last !== undefined)
    pairs.push([last, first]);
  return pairs;
}
