// Usage: node art/tools/clean-set-pieces.ts
// Makes art/sprites/object-drafts/<piece>-<set>.aseprite for the furniture sets' counters, sinks,
// tables and chairs, and exports the drawn view of each (finish-object.cjs then makes the mirrors).
// PixelLab's pixels stay as the bottom layer, put on the set's own palette colours; a second layer
// holds the repairs, measured against the grey guide the piece was drawn from (set-guides.cjs): its
// silhouette, its outline, and the faults named in REPAIRS. It overwrites the files: once one has been
// changed by hand, take it out of PIECES or SETS. The stoves have clean-set-stoves.ts.
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { exportFrames, runLua } from '../../scripts/sprites/aseprite.ts';
import {
  createImage,
  getPixel,
  readPng,
  setPixel,
  writePng,
  type Image,
  type Rgb,
} from '../../scripts/sprites/image.ts';
import { nearestColor, parsePalette, toHex } from '../../scripts/sprites/palette.ts';

const PIECES = ['counter', 'sink', 'table', 'chair', 'chair-back'] as const;
const SETS = ['grimy', 'highclass', 'midnight', 'retro'] as const;
type Piece = (typeof PIECES)[number];
type SetName = (typeof SETS)[number];

const INK = '0e0b14';
const colors = (text: string): Rgb[] => parsePalette(text.replaceAll(' ', '\n'));
const [ink] = colors(INK) as [Rgb];
const light = (c: Rgb): number => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;

/** The palette colours each set may use, so a scratch doesn't snap to some other set's colour. */
const STEEL = '0e0b14 272f3b 41454d 6c7992 8b9ab1 c3c5cf d9e0e4 f3f6ef';
const WORN_STEEL = '0e0b14 1d1b1f 3a3632 595347 7c7c7e a7a5a3 d9e0e4';
const RUST = '5a2412 945124 b55c32 66543c 888373';
const WORN_WOOD = '0e0b14 3b2418 473831 5e3a22 6e3f2e 8a5a32 957e54 b98550 888373 a7a5a3';
const BRASS = '5e3a22 945124 b98550 d8a741 f0cf4e fde3a0';
const MAHOGANY = '0e0b14 5a2412 6e222a 6e3f2e 957e54';
const CREAM = 'd3c1ad e8e4d7';
const BLACKS = '0e0b14 1d1b1f 41454d 4c545d 667077 8b9ab1 c3c5cf d9e0e4';
const RED = '5c1420 9e2834 c02226 d8504a f09990';

const WHITE = 'f3f6ef';

/** Below this difference between its strongest and weakest part, a colour is a plain grey. */
const GREY = 10;

function colorsOf(set: SetName, piece: Piece, c: Rgb): Rgb[] {
  const wooden = piece === 'table' || piece.startsWith('chair');
  const grey = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < GREY;
  switch (set) {
    case 'grimy':
      if (wooden) return colors(WORN_WOOD);
      return colors(grey ? WORN_STEEL : `${WORN_STEEL} ${RUST} 737a5f`);
    case 'highclass':
      return colors(wooden ? `${MAHOGANY} ${BRASS} ${CREAM}` : `${STEEL} ${BRASS}`);
    case 'midnight':
      return colors(BLACKS);
    case 'retro':
      if (grey || c.b > c.r) return colors(`${BLACKS} ${WHITE}`);
      return colors(c.r - c.g > 45 ? `0e0b14 ${RED}` : `0e0b14 ${CREAM} 888373`);
  }
}

/** Colour faults of whole pictures, put right before they go on the palette. */
function tint(set: SetName, piece: Piece, c: Rgb): Rgb {
  // The guide's blue tint got into this one; the stove and the sink are a neutral grey.
  if (set === 'grimy' && piece === 'counter' && c.b >= c.r) {
    const v = Math.round(light(c) * 1.02);
    return { r: v, g: v, b: v };
  }
  // Its steel lies halfway between two greys, which would make it blotchy.
  if (set === 'grimy' && piece === 'sink')
    return {
      r: Math.min(255, c.r * 1.12),
      g: Math.min(255, c.g * 1.12),
      b: Math.min(255, c.b * 1.12),
    };
  // Lighter than the front of the same chair.
  if (set === 'grimy' && piece === 'chair-back')
    return { r: Math.round(c.r * 0.76), g: Math.round(c.g * 0.76), b: Math.round(c.b * 0.8) };
  // Its left side is as black as the stove's; it would snap to a grey.
  if (set === 'midnight' && piece === 'counter' && light(c) < 60)
    return { r: c.r * 0.7, g: c.g * 0.7, b: c.b * 0.7 };
  return c;
}

type Put = (x: number, y: number, hex: string) => void;
type LightOfGuide = (x: number, y: number) => number | undefined;

/** Opens the gap under the backrest and shows the seat through it, as in the guide and the front. */
function openBack(put: Put, guide: LightOfGuide, seat: string): void {
  for (let y = 26; y <= 44; y++)
    for (let x = 16; x <= 21; x++) {
      const v = guide(x, y);
      if (v === undefined) continue;
      const underBackrest = y >= 30 + Math.floor((x - 14) / 2);
      if (underBackrest) put(x, y, v < 40 ? INK : seat);
    }
}

const REPAIRS: Partial<Record<`${Piece}-${SetName}`, (put: Put, guide: LightOfGuide) => void>> = {
  // Its handles were cut out with the background.
  'counter-midnight': (put) => {
    for (const x of [32, 36])
      for (let k = 7; k <= 11; k++)
        put(x, 56 - Math.floor(x / 2) + k, k === 7 ? 'd9e0e4' : 'a7a5a3');
  },
  'chair-back-highclass': (put, guide) => openBack(put, guide, 'e8e4d7'),
  'chair-back-midnight': (put, guide) => {
    openBack(put, guide, '4c545d');
    // The lit side of its frame is steel, as on the front.
    for (const [x, top] of [
      [13, 22],
      [23, 28],
      [33, 38],
    ] as const)
      for (let y = top; y < 56; y++) if ((guide(x, y) ?? 0) > 100) put(x, y, '8b9ab1');
  },
};

const DRAFTS = resolve('art/sprites/object-drafts');
const raw = (name: string): Image => readPng(join(DRAFTS, 'raw', `${name}.png`));
const palette = parsePalette(readFileSync('art/palette.hex', 'utf8')).map((c) => toHex(c).slice(1));
const work = mkdtempSync(join(tmpdir(), 'pieces-'));

const files = SETS.flatMap((set) =>
  PIECES.map((piece) => {
    const name = `${piece}-${set}` as const;
    const art = raw(`${name}-1`);
    const guide = raw(`guide-${piece}`);
    const base = createImage(48, 64);
    const repairs = createImage(48, 64);
    const solid = (x: number, y: number): boolean => getPixel(guide, x, y).a > 0;
    const put: Put = (x, y, hex) => setPixel(repairs, x, y, { ...colors(hex)[0]!, a: 255 });
    for (let y = 1; y < 63; y++)
      for (let x = 1; x < 47; x++) {
        if (!solid(x, y)) continue;
        const pixel = getPixel(art, x, y);
        const c = tint(set, piece, pixel);
        const at = pixel.a > 127 ? nearestColor(colorsOf(set, piece, c), c).color : ink;
        setPixel(base, x, y, { ...at, a: 255 });
        const edge = !(solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1));
        if (edge && toHex(at) !== `#${INK}`) put(x, y, INK);
      }
    REPAIRS[name]?.(put, (x, y) => (solid(x, y) ? getPixel(guide, x, y).r : undefined));
    const layers = (
      [
        ['PixelLab', base],
        ['repairs', repairs],
      ] as const
    ).map(([layer, image]) => {
      const png = join(work, `${name}-${layer}.png`);
      writePng(png, image);
      return { name: layer, png };
    });
    const view = piece === 'chair-back' ? 'ne' : 'se';
    const tag = `${piece === 'chair-back' ? 'chair' : piece}-${set}-${view}`;
    return { tag, layers, out: join(DRAFTS, `${name}.aseprite`) };
  }),
);
runLua('../../../art/tools/clean-set-pieces.lua', { palette, files });
for (const { tag, out } of files) {
  exportFrames(out, work);
  copyFileSync(join(work, `${tag}-0.png`), join(DRAFTS, `${tag}-0.png`));
}
rmSync(work, { recursive: true });
