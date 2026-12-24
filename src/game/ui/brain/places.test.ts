import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPixel, readPng } from '../../../../scripts/sprites/image.ts';
import { LOBES, NODE_IDS, STEM } from '../../../sim/skillNodes';
import { patchOwner, type Folds } from './flesh';
import { bentLine, BRAIN_HALF, lobeNodes, NERVES, placeOf, route, stepsTo } from './places';

const image = readPng(join(import.meta.dirname, '../../../../art/final/brain/folds.png'));
const pixels = Array.from({ length: image.width * image.height }, (_, i) =>
  getPixel(image, i % image.width, Math.floor(i / image.width)),
);
const folds: Folds = {
  w: image.width,
  h: image.height,
  light: Uint8Array.from(pixels, ({ r }) => r),
  depth: Uint8Array.from(pixels, ({ g }) => g),
  patch: Uint8Array.from(pixels, ({ b }) => b),
};

describe('where the nodes are on the brain', () => {
  it('puts every node on the patch that wakes with it', () => {
    for (const id of NODE_IDS) expect(patchOwner(folds, placeOf(id)), id).toBe(id);
  });

  it('keeps them on the brain, and far enough apart to press', () => {
    const places = NODE_IDS.map(placeOf);
    places.forEach((a, i) => {
      expect(Math.abs(a.x)).toBeLessThan(BRAIN_HALF.w);
      expect(Math.abs(a.y)).toBeLessThan(BRAIN_HALF.h);
      for (const b of places.slice(i + 1))
        expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(19);
    });
  });

  it('gives each lobe its 13 nodes, on its own side', () => {
    for (const lobe of LOBES) expect(lobeNodes(lobe)).toHaveLength(13);
    expect(placeOf('kitchen-big').x).toBeLessThan(0);
    expect(placeOf('kitchen-big').y).toBeLessThan(0);
    expect(placeOf('dining-big').x).toBeGreaterThan(0);
    expect(placeOf('dining-big').y).toBeGreaterThan(0);
  });
});

describe('the nerves', () => {
  it('join only nodes that are near each other', () => {
    for (const { a, b } of NERVES) {
      const [p, q] = [placeOf(a), placeOf(b)];
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(50);
    }
  });

  it('run from one place to the other without a gap', () => {
    const line = bentLine({ x: 3, y: 4 }, { x: 30, y: -12 }, 5);
    expect(line[0]).toEqual({ x: 3, y: 4 });
    expect(line.at(-1)).toEqual({ x: 30, y: -12 });
    line.slice(1).forEach(({ x, y }, i) => {
      expect(Math.max(Math.abs(x - line[i]!.x), Math.abs(y - line[i]!.y))).toBe(1);
    });
  });

  it('know the way from the stem', () => {
    expect(stepsTo(STEM)).toBe(0);
    expect(stepsTo('kitchen-3')).toBe(3);
    const owned = new Set<string>(['street-1', 'street-2', 'street-5']);
    const passes = (id: string) => owned.has(id);
    expect(route('street-6', passes)).toEqual([
      STEM,
      'street-1',
      'street-2',
      'street-5',
      'street-6',
    ]);
    expect(route('street-big', passes)).toEqual([]); // not joined to anything owned
  });
});
