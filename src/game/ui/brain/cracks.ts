import { STEM, skillNode, type LinkEnd } from '../../../sim/skillNodes';
import type { Point } from '../../iso';
import type { Fill } from '../shelf/pixels';
import { INK } from '../shelf/pixels';
import { BRONZE, DEEP_RED, steady, YELLOW } from './colors';
import { placeOf } from './places';

/** The cracks that run out of a node that is awake, and the nerves between nodes. */

/** A crack in the brain's units; `d` is how far from the node each dot is, along it. */
export interface Crack {
  dots: (Point & { d: number })[];
  /** Where it leaves its parent, how long it is meant to be, and how wide it starts. */
  from: number;
  length: number;
  width: number;
}

const GROWTH = {
  small: { cracks: 5, length: 17, width: 1.7 },
  medium: { cracks: 6, length: 22, width: 2.1 },
  big: { cracks: 8, length: 28, width: 2.7 },
} as const;

export const seedOf = (id: string): number =>
  [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 100003, 7);

/** Grows a node's cracks: always the same ones. They stop where `isFlesh` says the fold does. */
export function growCracks(id: LinkEnd, isFlesh: (x: number, y: number) => boolean): Crack[] {
  let seed = seedOf(id) + 5;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 6; i++) random(); // the first few follow the seed too closely
  const grown: Crack[] = [];
  const grow = (
    from: Point,
    angle: number,
    d: number,
    length: number,
    width: number,
    fork: number,
  ) => {
    const crack: Crack = { dots: [], from: d, length, width };
    let { x, y } = from;
    let [main, now, straight, along] = [angle, angle, 0, d];
    for (let gone = 0; gone < length; gone += 0.5, along += 0.5) {
      straight -= 0.5;
      if (straight <= 0) {
        // Short straight pieces with sharp corners.
        straight = 2 + random() * 3.5;
        now = main + (random() - 0.5) * 1.5;
        main += (random() - 0.5) * 0.3;
        if (fork < 2 && gone > 4 && random() < 0.5) {
          const turn = (random() < 0.5 ? -1 : 1) * (0.55 + random() * 0.5);
          const left = (length - gone) * (0.45 + random() * 0.3);
          grow({ x, y }, main + turn, along, left, width * (1 - gone / length) * 0.75, fork + 1);
        }
      }
      x += Math.cos(now) * 0.5;
      y += Math.sin(now) * 0.5;
      if (!isFlesh(x, y) && along > 5) break;
      crack.dots.push({ x, y, d: along });
    }
    if (crack.dots.length > 4) grown.push(crack);
  };
  const { cracks, length, width } = GROWTH[id === STEM ? 'big' : skillNode(id).size];
  const start = random() * 6.28;
  for (let i = 0; i < cracks; i++) {
    const angle = start + ((i + (random() - 0.5) * 0.6) / cracks) * 6.283;
    grow(placeOf(id), angle, 0, length * (0.65 + random() * 0.5), width, 0);
  }
  return grown;
}

export type NerveState = 'owned' | 'open' | 'closed';

/**
 * A nerve along `line`: a crack between two nodes that are awake, one that has begun towards a node
 * that can be reached, or a trace of dots.
 */
export function drawNerve(
  fill: Fill,
  line: readonly Point[],
  state: NerveState,
  seed: number,
): void {
  const last = line.length - 1;
  if (last < 2) return;
  const random = (n: number) => steady(n, seed);
  const point = (i: number): Point => line[Math.min(last, Math.max(0, i))] ?? { x: 0, y: 0 };
  const run = line.map((dot, i): Point => {
    const piece = Math.floor(i / 4.5);
    const f = i / 4.5 - piece;
    const t = i / last;
    const off =
      (random(piece) * (1 - f) + random(piece + 1) * f - 0.5) * 6 * Math.min(1, t * 6, (1 - t) * 6);
    const [a, b] = [point(i - 3), point(i + 3)];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return {
      x: Math.round(dot.x - ((b.y - a.y) / length) * off),
      y: Math.round(dot.y + ((b.x - a.x) / length) * off),
    };
  });
  if (state === 'closed') {
    run.forEach(({ x, y }, i) => i % 4 < 2 && fill(x, y, 1, 1, BRONZE));
    return;
  }
  if (state === 'open') {
    for (const { x, y } of run) fill(x, y, 2, 2, INK);
    run.forEach(({ x, y }, i) => i % 6 < 3 && fill(x, y, 1, 1, YELLOW));
    return;
  }
  const width = (i: number) =>
    Math.min(i, last - i) / last < 0.22 || random(Math.floor(i / 5) + 40) > 0.6 ? 3 : 2;
  run.forEach(({ x, y }, i) => fill(x - 1, y - 1, width(i) + 1, width(i) + 1, DEEP_RED));
  run.forEach(({ x, y }, i) => fill(x - 1, y - 1, width(i), width(i), INK));
  for (let i = 5; i < last - 4; i += 8) if (random(i) > 0.35) drawTwig(fill, run, i, random);
}

/** A small crack off to the side of a nerve. */
function drawTwig(
  fill: Fill,
  run: readonly Point[],
  i: number,
  random: (n: number) => number,
): void {
  const [from, next] = [run[i], run[i + 2]];
  if (!from || !next) return;
  const side = (random(i + 1) < 0.5 ? -1 : 1) * (0.8 + random(i + 2) * 0.6);
  const away = Math.atan2(next.y - from.y, next.x - from.x) + side;
  const length = 4 + random(i + 3) * 7;
  let { x, y } = from;
  let angle = away;
  for (let d = 0; d < length; d++) {
    if (d % 3 === 0) angle = away + (random(i + d + 9) - 0.5) * 1.3;
    x += Math.cos(angle);
    y += Math.sin(angle);
    const color = d > length * 0.45 ? DEEP_RED : INK;
    fill(Math.round(x), Math.round(y), d < length * 0.35 ? 2 : 1, 1, color);
  }
}
