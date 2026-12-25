/**
 * Numbers about an animation's movement that a still contact sheet hides: a loop that stalls or
 * jumps, a head that is redrawn as it moves, feet that slide. They point at frames to look at;
 * the eye decides.
 */
import { opaqueBounds, type Image } from './image.ts';

/** Rows from the top of the figure compared as its head. */
const HEAD_ROWS = 14;
/** How far a head may move between two frames, in px. */
const REACH = 4;
/** Redrawn head pixels between two frames that are worth a look. */
const REDRAWN = 8;
/** Rows above the anchor line whose pixels count as touching the floor. */
const FLOOR_ROWS = 3;

const differs = (a: Image, ai: number, b: Image, bi: number): boolean => {
  const aa = a.data[ai + 3] ?? 0;
  const ba = b.data[bi + 3] ?? 0;
  if (aa === 0 && ba === 0) return false;
  return (
    aa !== ba ||
    a.data[ai] !== b.data[bi] ||
    a.data[ai + 1] !== b.data[bi + 1] ||
    a.data[ai + 2] !== b.data[bi + 2]
  );
};

/** Pixels that differ between two frames of the same size. */
export function changedPixels(a: Image, b: Image): number {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) if (differs(a, i, b, i)) n++;
  return n;
}

/**
 * How many of the head's pixels are redrawn between two frames once its movement is taken out:
 * pixels whose colour is nowhere within 1 px of where the head went. 0 for a head that only
 * moves, also when it nods or its neighbours (a collar, an arm) move a pixel against it.
 */
export function headFlicker(a: Image, b: Image): number {
  const top = opaqueBounds(a);
  if (!top) return 0;
  let best = Infinity;
  for (let dy = -REACH; dy <= REACH; dy++) {
    for (let dx = -REACH; dx <= REACH; dx++) {
      let n = 0;
      for (let y = top.y0; y < Math.min(top.y0 + HEAD_ROWS, a.height) && n < best; y++)
        for (let x = 0; x < a.width; x++) if (!hasNear(b, x + dx, y + dy, a, x, y)) n++;
      best = Math.min(best, n);
    }
  }
  return best;
}

/** Whether `b` has the colour of `a`'s pixel (x, y) at (bx, by) or right next to it. */
function hasNear(b: Image, bx: number, by: number, a: Image, x: number, y: number): boolean {
  const from = (y * a.width + x) * 4;
  if ((a.data[from + 3] ?? 0) === 0) return true;
  for (let ny = Math.max(0, by - 1); ny <= Math.min(b.height - 1, by + 1); ny++)
    for (let nx = Math.max(0, bx - 1); nx <= Math.min(b.width - 1, bx + 1); nx++)
      if (!differs(a, from, b, (ny * b.width + nx) * 4)) return true;
  return false;
}

/** Runs of columns touching the floor: usually one per planted foot. */
export function footprints(img: Image, floor: number): Array<[from: number, to: number]> {
  const runs: Array<[number, number]> = [];
  for (let x = 0; x < img.width; x++) {
    let touching = false;
    for (let y = floor - FLOOR_ROWS; y < floor; y++)
      if ((img.data[(y * img.width + x) * 4 + 3] ?? 0) > 0) touching = true;
    if (!touching) continue;
    const last = runs.at(-1);
    if (last && x - last[1] <= 1) last[1] = x;
    else runs.push([x, x]);
  }
  return runs;
}

export interface MotionReport {
  frames: number;
  /** Changed pixels from each frame to the next; the last entry is the loop's seam. */
  steps: number[];
  /** Head pixels redrawn from each frame to the next. */
  head: number[];
  /** Each frame's top row: the bob. */
  bob: number[];
  /** Each frame's footprints. */
  feet: Array<Array<[number, number]>>;
  warnings: string[];
}

const median = (list: number[]): number =>
  [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** Measures one looping animation, frames in play order. */
export function motionReport(frames: Image[], floor: number): MotionReport {
  const pairs = frames.map(
    (frame, n) => [frame, frames[(n + 1) % frames.length] ?? frame] as const,
  );
  const steps = pairs.map(([a, b]) => changedPixels(a, b));
  const head = pairs.map(([a, b]) => headFlicker(a, b));
  const usual = median(steps);
  const seam = steps.at(-1) ?? 0;
  const warnings: string[] = [];
  if (frames.length > 2) {
    if (seam < usual / 4)
      warnings.push(
        `the loop stalls: the last frame is almost frame 0 (${seam} px, usual ${usual})`,
      );
    if (seam > usual * 1.75)
      warnings.push(`the loop jumps: ${seam} px at the seam, usual ${usual}`);
  }
  const redrawn = head.flatMap((n, i) => (n > REDRAWN ? [i] : []));
  if (redrawn.length) warnings.push(`the head is redrawn after frame ${redrawn.join(', ')}`);
  return {
    frames: frames.length,
    steps,
    head,
    bob: frames.map((f) => opaqueBounds(f)?.y0 ?? 0),
    feet: frames.map((f) => footprints(f, floor)),
    warnings,
  };
}
