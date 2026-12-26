/**
 * The quality gate for a refined animation: what must hold before the user sees it.
 *
 * On 2026-12-25 four refined walks had lost half of each step cycle, and every check passed,
 * because the checks only measured what was being improved. The gate asks the other question: is
 * everything the original did still there? Those four walks are its test cases
 * (fixtures/rejected-walks). Walks have a step chart (stepChart.ts), eating and other actions an
 * action chart (actionChart.ts).
 */
import { createHash } from 'node:crypto';
import { getPixel, type Image } from './image.ts';
import { checkAction, checkActionChart, LAP_ROWS } from './actionChart.ts';
import type { Chart } from './chart.ts';
import { difference, neighbours, rows, shape } from './compare.ts';
import { changedPixels, headFlicker } from './motionReport.ts';
import { checkGait, checkSteps } from './stepChart.ts';

/** The bottom rows of the figure compared as its legs. */
const LEG_ROWS = 13;
/** Leg pixels that may differ before a pose counts as another pose. */
const SAME_POSE = 60;
/** A pose that only moved this many px is still the same pose. */
const POSE_REACH = 2;
/** Share of the original's upper-body movement that must be left. */
const MOVEMENT_KEPT = 0.75;
/** New see-through or solid black pixels a frame may gain. */
const NEW_HOLES = 1;
const NEW_BLACK = 3;
const BLACK = { r: 0x0e, g: 0x0b, b: 0x14 };

export interface GateInput {
  before: Image[];
  after: Image[];
  /** The original frame behind each new frame. */
  from: number[];
  /** Why an original frame was left out, by its number. */
  dropped: Record<string, string>;
  /** The step chart of a walk or the action chart of anything else; null if there is nothing to chart. */
  chart: Chart | null;
  floor: number;
  /** False for an animation that plays once. */
  loops: boolean;
  /** One loop's time over the original's. */
  tempo: number;
}

/** How much the upper body's shape changes per frame, both moving and bending. */
export function upperMovement(frames: Image[], floor: number, loops = true): number {
  const upper = frames.map((f) => shape(rows(f, 0, floor - LAP_ROWS)));
  const steps = neighbours(upper, loops).map(([a, b]) => changedPixels(a, b));
  return steps.reduce((a, b) => a + b, 0) / Math.max(1, steps.length);
}

/** See-through pixels shut in by the figure on all four sides. */
export function holes(img: Image): number {
  const open = (x: number, y: number) => getPixel(img, x, y).a === 0;
  const seen = new Uint8Array(img.width * img.height);
  const queue: Array<[number, number]> = [];
  const visit = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
    if (seen[y * img.width + x] || !open(x, y)) return;
    seen[y * img.width + x] = 1;
    queue.push([x, y]);
  };
  for (let x = 0; x < img.width; x++) [0, img.height - 1].forEach((y) => visit(x, y));
  for (let y = 0; y < img.height; y++) [0, img.width - 1].forEach((x) => visit(x, y));
  for (let next = queue.pop(); next; next = queue.pop()) {
    const [x, y] = next;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  let shut = 0;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) if (open(x, y) && !seen[y * img.width + x]) shut++;
  return shut;
}

/** Pixels in the middle of a solid 3×3 block of outline black. */
export function blackPatches(img: Image): number {
  const black = (x: number, y: number) => {
    const c = getPixel(img, x, y);
    return c.a > 0 && c.r === BLACK.r && c.g === BLACK.g && c.b === BLACK.b;
  };
  let n = 0;
  for (let y = 1; y < img.height - 1; y++)
    for (let x = 1; x < img.width - 1; x++) {
      let all = true;
      for (let j = -1; j <= 1 && all; j++)
        for (let i = -1; i <= 1 && all; i++) all = black(x + i, y + j);
      if (all) n++;
    }
  return n;
}

/** Specks: groups of at most 3 pixels that touch nothing else, also not at a corner. */
export function specks(img: Image): number {
  const seen = new Uint8Array(img.width * img.height);
  let n = 0;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      if (seen[y * img.width + x] || getPixel(img, x, y).a === 0) continue;
      seen[y * img.width + x] = 1;
      const group: Array<[number, number]> = [[x, y]];
      for (let at = 0; at < group.length; at++) {
        const [gx, gy] = group[at] ?? [0, 0];
        for (let ny = Math.max(0, gy - 1); ny <= Math.min(img.height - 1, gy + 1); ny++)
          for (let nx = Math.max(0, gx - 1); nx <= Math.min(img.width - 1, gx + 1); nx++) {
            if (seen[ny * img.width + nx] || getPixel(img, nx, ny).a === 0) continue;
            seen[ny * img.width + nx] = 1;
            group.push([nx, ny]);
          }
      }
      if (group.length <= 3) n++;
    }
  return n;
}

/** Everything wrong with a refined animation; empty when it may go on to the blind review. */
export function gateProblems(input: GateInput): string[] {
  const { before, after, from, dropped, chart, floor, loops, tempo } = input;
  if (from.length !== after.length)
    return [`${after.length} frames, but the recipe names ${from.length} originals`];
  const problems: string[] = [];

  if (chart?.['hand'])
    problems.push(
      ...checkActionChart({ chart, before, floor, loops }),
      ...checkAction({ chart, before, after, from, floor, loops }),
    );
  else if (chart) problems.push(...checkGait(chart, before, floor), ...checkSteps(chart, from));

  const legs = (f: Image) => rows(f, floor - LEG_ROWS, floor);
  before.forEach((frame, n) => {
    if (dropped[n]?.trim()) return;
    const kept = after.some((f) => difference(legs(frame), legs(f), POSE_REACH) <= SAME_POSE);
    if (!kept) problems.push(`original frame ${n}: its leg pose is gone, and no reason is given`);
    else if (!from.includes(n)) problems.push(`original frame ${n} is left out without a reason`);
  });

  // A standing pose is one picture: there is no movement to keep.
  const moved = upperMovement(before, floor, loops);
  const share = upperMovement(after, floor, loops) / Math.max(1, moved);
  if (moved > 0 && share < MOVEMENT_KEPT)
    problems.push(`the upper body keeps only ${Math.round(share * 100)}% of its movement`);

  after.forEach((frame, n) => {
    const original = before[from[n] ?? -1];
    if (!original) return;
    const see = holes(frame) - holes(original);
    if (see > NEW_HOLES) problems.push(`frame ${n}: ${see} new see-through pixels in the figure`);
    if (specks(frame) > specks(original))
      problems.push(`frame ${n}: loose pixels float in the air`);
    const black = blackPatches(frame) - blackPatches(original);
    if (black > NEW_BLACK) problems.push(`frame ${n}: a new solid black patch (${black} px)`);
  });

  const flicker = (frames: Image[]) =>
    neighbours(frames, loops).reduce((sum, [a, b]) => sum + headFlicker(a, b), 0);
  if (flicker(after) > flicker(before)) problems.push('the head flickers more than before');
  if (tempo < 0.75 || tempo > 1.25)
    problems.push(`a loop takes ${Math.round(tempo * 100)}% of its old time: ask the user first`);
  return problems;
}

/** Names these exact frames, so that a review of other frames doesn't count. */
export function fingerprint(clips: Image[][]): string {
  const hash = createHash('sha256');
  for (const clip of clips)
    for (const { width, height, data } of clip) {
      hash.update(`${width}x${height}`);
      hash.update(data);
    }
  return hash.digest('hex').slice(0, 16);
}

/** What the blind reviewer writes (art/gait/<sprite>.verdict.json). */
export interface Verdict {
  fingerprint: string;
  animations: Record<
    string,
    Record<'X' | 'Y', { steps: string; problems: string[] }> & {
      /** The worse of the two as an animation, or "same". */
      worse: 'X' | 'Y' | 'same';
      why: string;
    }
  >;
}

/** Which letter the new version has in the blind review: fixed by the frames, not guessable. */
export const newIs = (print: string, animation: string): 'X' | 'Y' =>
  (createHash('sha256').update(`${print} ${animation}`).digest()[0] ?? 0) % 2 ? 'X' : 'Y';

/**
 * What the blind review leaves open. A fault the reviewer names must be fixed, or answered in the
 * review file's `answers`, which the user's page shows. "Worse" can't be answered away.
 */
export function verdictProblems(
  verdict: Verdict | null,
  print: string,
  animations: string[],
  answers: Record<string, string> = {},
): string[] {
  if (!verdict) return ['no blind review yet (npm run sprites:ase -- blind)'];
  if (verdict.fingerprint !== print) return ['the blind review is of other frames: review again'];
  return animations.flatMap((animation) => {
    const seen = verdict.animations[animation];
    if (!seen) return [`${animation}: not in the blind review`];
    const ours = newIs(print, animation);
    return [
      ...(seen.worse === ours ? [`${animation}: the reviewer finds it worse: ${seen.why}`] : []),
      ...seen[ours].problems
        .filter((p) => !answers[p]?.trim())
        .map((p) => `${animation}: the reviewer saw: ${p}`),
    ];
  });
}
