import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  fingerprint,
  gateProblems,
  holes,
  newIs,
  verdictProblems,
  type GateInput,
  type Verdict,
} from './gate.ts';
import type { Chart } from './chart.ts';
import { createImage, crop, readPng, setPixel, type Image } from './image.ts';

const ART = join(import.meta.dirname, '..', '..', 'art');
const FIXTURES = join(import.meta.dirname, 'fixtures', 'rejected-walks');

/** The walks the user rejected on 2026-12-25, with the originals each new frame was made from. */
const REJECTED: Array<[sprite: string, animation: string, from: number[]]> = [
  ['zombie-glutton', 'walk-se', [0, 2, 7, 8, 9, 10, 11, 12]],
  ['zombie-glutton', 'walk-ne', [0, 1, 2, 3, 4, 9, 10, 11]],
  ['zombie-sous-chef', 'walk-se', [0, 1, 5, 6, 7, 8, 9, 10]],
  ['zombie-sous-chef', 'walk-ne', [0, 1, 2, 3, 4, 9, 9, 10]],
];

const FLOOR: Record<string, number> = {
  worker: 46,
  'zombie-glutton': 54,
  'zombie-sous-chef': 50,
};

function originals(sprite: string, animation: string): Image[] {
  const frames: Image[] = [];
  const path = () => join(ART, 'final', sprite, `${animation}-${frames.length}.png`);
  while (existsSync(path())) frames.push(readPng(path()));
  return frames;
}

function rejected(sprite: string, animation: string, count: number): Image[] {
  const sheet = readPng(join(FIXTURES, `${sprite}-${animation}.png`));
  const w = sheet.width / count;
  return Array.from({ length: count }, (_, n) =>
    crop(sheet, { x0: n * w, y0: 0, x1: (n + 1) * w - 1, y1: sheet.height - 1 }),
  );
}

function unchanged(sprite: string, animation: string): GateInput {
  const before = originals(sprite, animation);
  const charts = JSON.parse(readFileSync(join(ART, 'gait', `${sprite}.json`), 'utf8')) as Record<
    string,
    Chart
  >;
  return {
    before,
    after: before.map((f) => ({ ...f, data: f.data.slice() })),
    from: before.map((_, n) => n),
    dropped: {},
    chart: charts[animation] ?? null,
    loops: true,
    floor: FLOOR[sprite] ?? 0,
    tempo: 1,
  };
}

/** The gate's input for the walk with only these original frames, a reason given for the rest. */
function only(input: GateInput, from: number[], after: Image[]): GateInput {
  const dropped = Object.fromEntries(input.from.map((n) => [n, 'It looked like a glitch']));
  return { ...input, after, from, dropped };
}

describe('the gate', () => {
  it.each(REJECTED)('rejects the %s %s that lost half a step', (sprite, animation, from) => {
    const input = unchanged(sprite, animation);
    const after = rejected(sprite, animation, from.length);
    // Even with a reason for every dropped frame and the old timing.
    const excused = gateProblems(only(input, from, after)).join('\n');
    expect(excused).toMatch(/lost part of its step|jumps/);
    const plain = gateProblems({ ...input, after, from }).join('\n');
    expect(plain).toContain('its leg pose is gone');
  });

  it.each(
    Object.keys(FLOOR).flatMap((s) => [
      [s, 'walk-se'],
      [s, 'walk-ne'],
    ]),
  )('passes the approved %s %s', (sprite, animation) => {
    expect(gateProblems(unchanged(sprite, animation))).toEqual([]);
  });

  it('rejects a body that stopped moving, though its legs are all there', () => {
    const input = unchanged('zombie-glutton', 'walk-se');
    const [first] = input.before;
    const legs = 54 - 20;
    const after = input.before.map((f) => {
      const data = f.data.slice();
      data.set(first!.data.subarray(0, legs * f.width * 4));
      return { ...f, data };
    });
    expect(gateProblems({ ...input, after }).join('\n')).toContain('of its movement');
  });

  it('asks no movement of a standing pose, which is one picture', () => {
    const input = unchanged('worker', 'idle-se');
    expect(input.before).toHaveLength(1);
    expect(gateProblems(input)).toEqual([]);
  });

  it('rejects a new hole, a black patch, a loose pixel and another speed', () => {
    const input = unchanged('worker', 'walk-se');
    const [first] = input.after;
    for (let y = 26; y < 28; y++)
      for (let x = 22; x < 26; x++) setPixel(first!, x, y, { r: 0, g: 0, b: 0, a: 0 });
    const second = input.after[1]!;
    for (let y = 22; y < 28; y++)
      for (let x = 20; x < 27; x++) setPixel(second, x, y, { r: 14, g: 11, b: 20, a: 255 });
    setPixel(input.after[2]!, 1, 1, { r: 14, g: 11, b: 20, a: 255 });
    const problems = gateProblems({ ...input, tempo: 0.5 }).join('\n');
    expect(problems).toContain('see-through');
    expect(problems).toContain('black patch');
    expect(problems).toContain('frame 2: loose pixels');
    expect(problems).toContain('50% of its old time');
  });

  it('accepts a window between limbs with a reason, but still no small gaps', () => {
    const ring = (size: number) => {
      const img = createImage(20, 20);
      for (let y = 2; y < 4 + size; y++)
        for (let x = 2; x < 4 + size; x++)
          if (x === 2 || y === 2 || x === 3 + size || y === 3 + size)
            setPixel(img, x, y, { r: 200, g: 0, b: 0, a: 255 });
      return img;
    };
    expect(holes(ring(4))).toBe(16);
    expect(holes(ring(4), 12)).toBe(0);
    expect(holes(ring(2), 12)).toBe(4);
  });

  it('rejects a step chart that does not match the picture', () => {
    const input = unchanged('worker', 'walk-se');
    const near = input.chart!['near']!.map((e) => (e === 'planted 29' ? 'planted 5' : e));
    expect(gateProblems({ ...input, chart: { ...input.chart, near } }).join('\n')).toContain(
      'nothing is there',
    );
  });
});

describe('the blind review', () => {
  const print = fingerprint([originals('worker', 'walk-se')]);
  const ours = newIs(print, 'walk-se');
  const theirs = ours === 'X' ? 'Y' : 'X';
  const look = { steps: 'both feet', problems: [] as string[] };
  const verdict = (worse: 'X' | 'Y' | 'same', problems: string[] = []): Verdict => ({
    fingerprint: print,
    animations: {
      'walk-se': { X: look, Y: look, [ours]: { ...look, problems }, worse, why: 'stiff' } as never,
    },
  });
  const check = (v: Verdict | null) => verdictProblems(v, print, ['walk-se']);

  it('counts only for exactly these frames', () => {
    expect(check(null)).toHaveLength(1);
    expect(check({ ...verdict('same'), fingerprint: 'other' })).toHaveLength(1);
    expect(check(verdict('same'))).toEqual([]);
    expect(check(verdict(theirs))).toEqual([]);
  });

  it('blocks a new version that is worse or has a problem', () => {
    expect(check(verdict(ours))).toEqual(['walk-se: the reviewer finds it worse: stiff']);
    const fault = verdict('same', ['stiff face']);
    expect(check(fault)).toHaveLength(1);
    const answers = { 'stiff face': 'It flickered before' };
    expect(verdictProblems(fault, print, ['walk-se'], answers)).toEqual([]);
    expect(verdictProblems(verdict(ours), print, ['walk-se'], answers)).toHaveLength(1);
  });
});
