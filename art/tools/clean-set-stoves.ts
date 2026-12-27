// Usage: node art/tools/clean-set-stoves.ts
// Makes art/sprites/object-drafts/stove-<set>.aseprite for the furniture sets' stoves, and exports
// each one's SE frame. PixelLab's own pixels stay as the base: they are put on the palette one
// material at a time (rust onto the rusts, brass onto the golds), so shading isn't flattened, and cut
// to the exact box. clean-set-stoves.lua then adds the hand-made layers in Aseprite. It overwrites
// the files: once one has been changed by hand, take it out of SETS. finish-object.cjs then makes
// the SW mirrors.
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { exportFrames, runLua } from '../../scripts/sprites/aseprite.ts';
import { readPng, writePng } from '../../scripts/sprites/image.ts';
import { parsePalette, toHex } from '../../scripts/sprites/palette.ts';

type Rgb = readonly [number, number, number];
/** Palette colours from dark to light, each with the brightness from which it is used. */
type Ramp = ReadonlyArray<readonly [number, string]>;
interface Look {
  /** Which ramp a colour belongs to. */
  material: (c: Rgb) => string;
  ramps: Record<string, Ramp>;
}

const light = ([r, g, b]: Rgb): number => 0.3 * r + 0.59 * g + 0.11 * b;
const warmth = ([r, , b]: Rgb): number => r - b;

const STEEL: Ramp = [
  [0, '0e0b14'],
  [22, '1d1b1f'],
  [36, '272f3b'],
  [56, '41454d'],
  [76, '4c545d'],
  [100, '6c7992'],
  [138, '8b9ab1'],
  [168, 'c3c5cf'],
  [208, 'd9e0e4'],
  [236, 'f3f6ef'],
];

const LOOKS: Record<string, Look> = {
  grimy: {
    material: (c) => {
      if (warmth(c) > 58) return 'rust';
      if (warmth(c) > 20) return 'stain';
      return c[1] > c[0] + 3 && light(c) < 105 ? 'glass' : 'metal';
    },
    ramps: {
      rust: [
        [0, '5a2412'],
        [62, '945124'],
        [104, 'b55c32'],
      ],
      stain: [
        [0, '3b2418'],
        [48, '5e3a22'],
        [74, '66543c'],
        [112, '888373'],
      ],
      glass: [
        [0, '1d1b1f'],
        [36, '3a3632'],
        [58, '41454d'],
        [74, '4c545d'],
        [89, '667077'],
      ],
      metal: [
        [0, '0e0b14'],
        [22, '1d1b1f'],
        [44, '3a3632'],
        [62, '595347'],
        [100, '7c7c7e'],
        [136, 'a7a5a3'],
        [175, 'd9e0e4'],
      ],
    },
  },
  highclass: {
    material: (c) => (warmth(c) > 18 ? 'brass' : 'steel'),
    ramps: {
      steel: STEEL,
      brass: [
        [0, '3b2418'],
        [46, '5e3a22'],
        [80, '945124'],
        [112, 'd8a741'],
        [165, 'f0cf4e'],
        [205, 'fde3a0'],
      ],
    },
  },
  midnight: {
    material: (c) => (c[2] > c[0] + 45 ? 'flame' : 'black'),
    ramps: {
      black: [
        [0, '0e0b14'],
        [22, '1d1b1f'],
        [44, '41454d'],
        [76, '4c545d'],
        [100, '667077'],
        [130, '8b9ab1'],
        [165, 'abbecf'],
        [200, 'd9e0e4'],
      ],
      flame: [
        [0, '455f87'],
        [95, '2998e2'],
      ],
    },
  },
  retro: {
    material: (c) => {
      if (c[0] > c[1] + 50) return 'red';
      return warmth(c) > 8 ? 'enamel' : 'steel';
    },
    ramps: {
      steel: STEEL,
      red: [
        [0, '5c1420'],
        [42, '9e2834'],
        [68, 'c02226'],
        [100, 'd8504a'],
        [140, 'f09990'],
      ],
      enamel: [
        [0, '888373'],
        [150, 'd3c1ad'],
        [214, 'e8e4d7'],
      ],
    },
  },
};

const DRAFTS = resolve('art/sprites/object-drafts');
const palette = parsePalette(readFileSync('art/palette.hex', 'utf8')).map((c) => toHex(c).slice(1));
const box = readPng(join(DRAFTS, 'raw', 'box-44x24.png'));
const work = mkdtempSync(join(tmpdir(), 'stoves-'));

const stoves = Object.entries(LOOKS).map(([set, { material, ramps }]) => {
  const image = readPng(join(DRAFTS, 'raw', `stove-${set}-3.png`));
  // PixelLab drew these two a pixel too high.
  if (set === 'midnight' || set === 'retro') image.data.copyWithin(image.width * 4, 0);
  for (let i = 0; i < image.data.length; i += 4) {
    if (!image.data[i + 3] || !box.data[i + 3]) {
      image.data.fill(0, i, i + 4);
      continue;
    }
    const c = [image.data[i]!, image.data[i + 1]!, image.data[i + 2]!] as const;
    const hex = ramps[material(c)]!.findLast(([from]) => light(c) >= from)![1];
    image.data.set([...Buffer.from(hex, 'hex'), 255], i);
  }
  const base = join(work, `${set}.png`);
  writePng(base, image);
  return { set, base, out: join(DRAFTS, `stove-${set}.aseprite`) };
});
runLua('../../../art/tools/clean-set-stoves.lua', {
  palette,
  box: join(DRAFTS, 'raw', 'box-44x24.png'),
  stoves,
});
for (const { set, out } of stoves) {
  exportFrames(out, work);
  copyFileSync(join(work, `stove-${set}-se-0.png`), join(DRAFTS, `stove-${set}-se-0.png`));
}
rmSync(work, { recursive: true });
