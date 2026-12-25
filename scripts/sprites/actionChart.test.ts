import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Chart } from './chart.ts';
import { cycle } from './chart.ts';
import { gateProblems, type GateInput } from './gate.ts';
import { readPng } from './image.ts';

const ART = join(import.meta.dirname, '..', '..', 'art');
const charts = JSON.parse(
  readFileSync(join(ART, 'gait', 'zombie-astronaut.json'), 'utf8'),
) as Record<string, Chart>;

/** The astronaut's approved eating, unchanged. */
function eating(animation: string): GateInput {
  const before = Array.from({ length: 13 }, (_, n) =>
    readPng(join(ART, 'final', 'zombie-astronaut', `${animation}-${n}.png`)),
  );
  return {
    before,
    after: before,
    from: before.map((_, n) => n),
    dropped: {},
    chart: charts[animation] ?? null,
    floor: 50,
    loops: true,
    tempo: 1,
  };
}

/** Only these original frames, with a reason for each of the others and the old speed. */
function only(input: GateInput, from: number[]): string {
  const dropped = Object.fromEntries(input.from.map((n) => [n, 'It looked like a glitch']));
  const after = from.flatMap((n) => input.before[n] ?? []);
  return gateProblems({ ...input, after, from, dropped }).join('\n');
}

describe('the gate, for eating', () => {
  it.each(['eat-se', 'eat-ne'])('passes the approved %s', (animation) => {
    expect(gateProblems(eating(animation))).toEqual([]);
  });

  it.each(['eat-se', 'eat-ne'])('rejects %s without the hands at the mouth', (animation) => {
    expect(only(eating(animation), [0, 1, 2, 3, 11, 12])).toContain('the hand lost part');
  });

  it('rejects one bite fewer, also with a reason', () => {
    expect(only(eating('eat-se'), [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12])).toContain(
      'the mouth lost part',
    );
  });

  it('rejects a head that is steady but no longer chews', () => {
    const input = eating('eat-se');
    const shut: Record<number, number> = { 4: 5, 7: 5, 9: 10 };
    const after = input.before.map((f, n) => input.before[shut[n] ?? n] ?? f);
    expect(gateProblems({ ...input, after }).join('\n')).toContain('the mouth hardly moves');
  });

  it('rejects a frame that is not the pose it says it is', () => {
    const input = eating('eat-ne');
    const after = input.before.map((f, n) => (n === 3 ? (input.before[1] ?? f) : f));
    expect(gateProblems({ ...input, after }).join('\n')).toContain('frame 3 is not the pose');
  });

  it('rejects a chart that does not match the picture', () => {
    const input = eating('eat-se');
    const hand = input.chart!['hand']!.map((e) => (e === 'raise 40' ? 'raise 30' : e));
    const problems = gateProblems({ ...input, chart: { ...input.chart, hand } }).join('\n');
    expect(problems).toContain('the chart has the hand at 30, it reaches 40');
  });

  it('rejects a charted bite where the picture stands still', () => {
    const input = eating('eat-se');
    const before = input.before.map((f, n) => (n === 5 ? (input.before[4] ?? f) : f));
    expect(gateProblems({ ...input, before, after: before }).join('\n')).toContain(
      "the picture doesn't",
    );
  });
});

describe('the order of phases', () => {
  it('is the same for a loop that starts elsewhere, but not for one that plays once', () => {
    const [a, b] = [
      ['rest', 'raise', 'hold', 'hold'],
      ['hold', 'rest', 'raise', 'hold'],
    ];
    expect(cycle(a, true)).toBe(cycle(b, true));
    expect(cycle(a, false)).toBe('rest → raise → hold');
    expect(cycle(b, false)).toBe('hold → rest → raise → hold');
  });
});
