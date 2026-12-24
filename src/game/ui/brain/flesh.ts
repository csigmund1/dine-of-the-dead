import { STEM, type LinkEnd, type NodeId } from '../../../sim/skillNodes';
import type { Point } from '../../iso';
import { INK } from '../shelf/pixels';
import type { Camera } from './camera';
import { DEEP_RED, LIGHT_PLUM, packed, PLUM, RED, WHITE } from './colors';
import FOLDS from './folds.json';
import { BRAIN_HALF } from './places';

/**
 * The brain's flesh. It is coloured pixel by pixel from smooth fields (art/final/brain/folds.png),
 * so it can be drawn at any zoom while its pixels stay the size of the rest of the picture.
 */

/** What is round the brain in the fields, in units, and how many samples one unit has. */
const MARGIN = 40;
const SAMPLES = 2;
/** The fields keep distances larger, to be finer than a unit. */
const CREASE_SCALE = 12;
const OUTSIDE_SCALE = 5;

/** The fields, a number from 0 to 255 for every sample. */
export interface Folds {
  w: number;
  h: number;
  /** How much light falls on it. */
  light: Uint8Array;
  /** How far the nearest crease is or, outside the brain, how far the brain is. */
  depth: Uint8Array;
  /** Which patch it belongs to; 0 is outside. */
  patch: Uint8Array;
}

/** `data` is folds.png's pixels, four numbers each. */
export function readFolds({ data, width, height }: ImageData): Folds {
  const channel = (c: number) =>
    Uint8Array.from({ length: width * height }, (_, i) => data[4 * i + c] ?? 0);
  return { w: width, h: height, light: channel(0), depth: channel(1), patch: channel(2) };
}

const sampleAt = ({ w, h }: Folds, x: number, y: number): number => {
  const column = Math.round((x + BRAIN_HALF.w + MARGIN) * SAMPLES);
  const row = Math.round((y + BRAIN_HALF.h + MARGIN) * SAMPLES);
  return column < 0 || row < 0 || column >= w || row >= h ? -1 : row * w + column;
};
/** Whether a place is on a fold, and not in a crease or off the brain. */
export function isFlesh(folds: Folds, x: number, y: number): boolean {
  const i = sampleAt(folds, x, y);
  return (folds.patch[i] ?? 0) > 0 && (folds.depth[i] ?? 0) > 8;
}
/** The node whose patch a place is on; undefined for a plain one, or off the brain. */
export function patchOwner(folds: Folds, { x, y }: Point): LinkEnd | undefined {
  const patch = PATCHES[(folds.patch[sampleAt(folds, x, y)] ?? 0) - 1];
  return typeof patch === 'string' ? patch : undefined;
}

/** Every patch's node or, for a plain one, the nodes round it. */
const PATCHES = FOLDS as readonly (LinkEnd | NodeId[])[];
/** A plain patch wakes with this much of what is round it. */
const ENOUGH = 0.6;

/** A patch: asleep, awake, or waking from a place outwards. */
export interface Patch {
  awake: boolean;
  /** A thought is passing. */
  bright?: boolean;
  from?: Point;
  reach?: number;
}

/** What has just been bought: where, and how far the flesh round it has woken. */
export interface Waking {
  id: NodeId;
  from: Point;
  reach: number;
}

/** Every patch as it is now, from the first. `owned` includes a node that is `waking`. */
export function patches(
  owned: ReadonlySet<LinkEnd>,
  waking: Waking | null,
  bright: readonly LinkEnd[] = [],
): Patch[] {
  const wakes = (reach: number): Patch =>
    waking ? { awake: false, from: waking.from, reach } : { awake: true };
  return PATCHES.map((patch) => {
    if (typeof patch === 'string') {
      if (patch === waking?.id) return wakes(waking.reach);
      const awake = patch === STEM || owned.has(patch);
      return { awake, bright: awake && patch !== STEM && bright.includes(patch) };
    }
    const need = Math.ceil(patch.length * ENOUGH);
    const now = patch.filter((id) => owned.has(id)).length;
    const before = now - (waking && patch.includes(waking.id) ? 1 : 0);
    if (now < need) return { awake: false };
    return before >= need || !waking ? { awake: true } : wakes(waking.reach * 0.9);
  });
}

/** A ring in which the flesh is pushed outwards: a shudder, or the slow swell. */
export interface Ripple {
  at: Point;
  radius: number;
  width: number;
  push: number;
}

export interface FleshLook {
  patches: readonly Patch[];
  /** The lights are down. */
  dim: boolean;
  /** The quarter that is pointed at: which way it lies from the stem. */
  lit: Point | null;
  ripple: Ripple | null;
  /** Only this much of it is out of the dark, in the picture's pixels. */
  clearing: { x: number; y: number; radius: number } | null;
}

// From the crease up to where the light shines.
const ramp = (...colors: string[]) => Uint32Array.from(colors, packed);
const ASLEEP = ramp(INK, PLUM, LIGHT_PLUM, '#6b4473', '#6b4473', '#9a6a9e');
const POINTED_AT = ramp('#1d1b1f', LIGHT_PLUM, '#6b4473', '#9a6a9e', '#9a6a9e', '#eb9cb4');
const AWAKE = ramp(DEEP_RED, RED, '#9a6a9e', '#eb9cb4', '#eb9cb4', WHITE);
/** Which step of a ramp this much light gives. */
const stepOf = (light: number): number =>
  light < 62 ? 1 : light < 104 ? 2 : light < 178 ? 3 : light < 240 ? 4 : 5;
const [NIGHT, HAZE, FRONT, SPARK] = [
  packed(INK),
  packed('#1d1b1f'),
  packed(WHITE),
  packed('#fde3a0'),
];

const noiseAt = (x: number, y: number): number => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5;
  return n - Math.floor(n);
};
/** Soft noise from 0 to 1, for edges that are not drawn with a compass. */
function soft(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j];
  const top = noiseAt(i, j) * (1 - a) + noiseAt(i + 1, j) * a;
  const foot = noiseAt(i, j + 1) * (1 - a) + noiseAt(i + 1, j + 1) * a;
  return top * (1 - b) + foot * b;
}

/** Paints a whole picture, `w` wide, into an ImageData's buffer. This runs for every pixel. */
export function paintFlesh(
  out: Uint32Array,
  w: number,
  middle: Point,
  { x: atX, y: atY, zoom }: Camera,
  folds: Folds,
  { patches: all, dim, lit, ripple, clearing }: FleshLook,
): void {
  const { w: columns, h: rows, light, depth, patch } = folds;
  const unit = 1 / zoom;
  /** A crease is always a line of about two pixels. */
  const crease = Math.max(0.8 * unit, 0.5) * CREASE_SCALE;
  const h = out.length / w;
  for (let py = 0, k = 0; py < h; py++)
    for (let px = 0; px < w; px++, k++) {
      if (
        clearing &&
        Math.hypot(px - clearing.x, py - clearing.y) > clearing.radius + ((px * 7 + py * 13) % 5)
      ) {
        out[k] = NIGHT;
        continue;
      }
      let x = atX + (px - middle.x) * unit;
      let y = atY + (py - middle.y) * unit;
      if (ripple) {
        const [dx, dy] = [x - ripple.at.x, y - ripple.at.y];
        const distance = Math.hypot(dx, dy) || 1;
        const off = Math.abs(distance - ripple.radius) / ripple.width;
        if (off < 1) {
          const push = ((Math.cos(off * Math.PI) + 1) * 0.5 * ripple.push) / distance;
          x -= dx * push;
          y -= dy * push;
        }
      }
      const fx = (x + BRAIN_HALF.w + MARGIN) * SAMPLES;
      const fy = (y + BRAIN_HALF.h + MARGIN) * SAMPLES;
      const [column, row] = [fx | 0, fy | 0];
      if (fx < 0 || fy < 0 || column >= columns - 1 || row >= rows - 1) {
        out[k] = NIGHT;
        continue;
      }
      const i = row * columns + column;
      const deep = depth[i] ?? 0;
      const own = all[(patch[i] ?? 0) - 1];
      if (!own) {
        // A little haze round the brain, so its edge is not cut out of the dark.
        const away = deep / OUTSIDE_SCALE;
        const haze = away >= 1.2 * unit + 0.4 && away < 7 && (px + py) % 2 === 0;
        out[k] = haze && away + soft(x / 6, y / 6) * 5 < 8 ? HAZE : NIGHT;
        continue;
      }
      let awake = own.awake;
      let front = false;
      if (own.from) {
        const spread = Math.hypot(x - own.from.x, y - own.from.y) + (soft(x / 3, y / 3) - 0.5) * 6;
        const reach = own.reach ?? 0;
        awake = spread < reach;
        front = Math.abs(spread - reach) < 1.7;
      }
      const [a, b] = [fx - column, fy - row];
      const shine =
        ((light[i] ?? 0) * (1 - a) + (light[i + 1] ?? 0) * a) * (1 - b) +
        ((light[i + columns] ?? 0) * (1 - a) + (light[i + columns + 1] ?? 0) * a) * b;
      let step = deep < crease ? 0 : stepOf(shine);
      if (own.bright && step > 1) step = Math.min(5, step + (step === 3 ? 2 : 1));
      else if (dim && step > 1) step--;
      if (front && step) out[k] = step > 2 ? FRONT : SPARK;
      else {
        const colors = awake ? AWAKE : lit && x * lit.x > 0 && y * lit.y > 0 ? POINTED_AT : ASLEEP;
        out[k] = colors[step] ?? NIGHT;
      }
    }
}
