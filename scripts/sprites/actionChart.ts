/**
 * The action chart of an animation in place, such as eating: what the hands and the mouth do, and
 * whether a refined version still does it.
 *
 *   hand:  "rest 44", "raise 43", "hold 39", "lower 42": the phase, and the figure's furthest
 *          column above the lap. "hold" is the hand at its goal (at the mouth, over a pan).
 *   mouth: "closed 33,23", "open 33,23": the middle of the lips; "hidden ~" when seen from behind.
 *          Flicker can look like a bite, so whether "open" is right is for the eye to judge.
 */
import { cycle, type Chart } from './chart.ts';
import { difference, neighbours, rows, shape } from './compare.ts';
import { crop, getPixel, type Image } from './image.ts';
import { changedPixels } from './motionReport.ts';

const HAND = ['rest', 'raise', 'hold', 'lower'];
const MOUTH = ['closed', 'open', 'hidden'];

/** Rows above the anchor that are lap and legs. */
export const LAP_ROWS = 19;
/** How far the reach in a frame may be from the chart, in px. */
const REACH_SLACK = 1;
/** Pixels of the upper body's shape that may differ from the original pose. */
const SAME_SHAPE = 20;
/** Share of a bite's changing pixels that must be left. */
const BITE_KEPT = 0.5;
/** Changing pixels around the lips below which the chart's bite isn't in the picture. */
const BITE = 2;

interface Entry {
  phase: string;
  at: number[];
}

function parse(entry: string, phases: string[]): Entry {
  const [phase = '', at = ''] = entry.split(' ');
  if (!phases.includes(phase) || !/^(~|\d+(,\d+)?)$/.test(at))
    throw new Error(`Bad action chart entry "${entry}": use "hold 39" or "open 33,23"`);
  return { phase, at: at === '~' ? [] : at.split(',').map(Number) };
}

/** The furthest column to the right above the lap: both views reach that way. */
export function reach(img: Image, floor: number): number {
  for (let x = img.width - 1; x >= 0; x--)
    for (let y = 0; y < floor - LAP_ROWS; y++) if (getPixel(img, x, y).a > 0) return x;
  return -1;
}

/** The lips and what is right around them. */
function lips(img: Image, { at: [x = 0, y = 0] }: Entry): Image {
  return crop(img, { x0: x - 2, y0: y - 1, x1: x + 2, y1: y + 2 });
}

export interface ActionInput {
  chart: Chart;
  before: Image[];
  after: Image[];
  from: number[];
  floor: number;
  loops: boolean;
}

/** Whether the chart says what the original frames show. */
export function checkActionChart(input: Omit<ActionInput, 'after' | 'from'>): string[] {
  const { chart, before, floor, loops } = input;
  const { hand, mouth } = chart;
  if (!hand || !mouth)
    return ['the action chart needs a hand and a mouth ("hidden ~" from behind)'];
  for (const [part, entries] of Object.entries({ hand, mouth }))
    if (entries.length !== before.length)
      return [`the chart has ${entries.length} entries for the ${part}, not ${before.length}`];
  const problems: string[] = [];
  const hands = hand.map((e) => parse(e, HAND));
  if (!hands.some((h) => h.phase === 'hold'))
    problems.push('the chart never has the hand at its goal');
  before.forEach((frame, n) => {
    const [charted] = hands[n]?.at ?? [];
    const seen = reach(frame, floor);
    if (charted === undefined || Math.abs(seen - charted) > REACH_SLACK)
      problems.push(`frame ${n}: the chart has the hand at ${charted ?? '~'}, it reaches ${seen}`);
  });
  const mouths = before.map((frame, n) => ({ frame, ...parse(mouth[n] ?? '', MOUTH) }));
  for (const [a, b] of neighbours(mouths, loops))
    if (isBite(a, b) && changedPixels(lips(a.frame, a), lips(b.frame, b)) < BITE)
      problems.push(`the chart opens or shuts the mouth at ${b.at.join(',')}, the picture doesn't`);
  return problems;
}

const isBite = (a: Entry, b: Entry): boolean =>
  a.phase !== b.phase && a.phase !== 'hidden' && b.phase !== 'hidden';

/** Whether the hands still make their whole movement, and the mouth every bite. */
export function checkAction(input: ActionInput): string[] {
  const { chart, before, after, from, floor, loops } = input;
  const problems: string[] = [];
  for (const [part, phases] of [
    ['hand', HAND],
    ['mouth', MOUTH],
  ] as const) {
    const old = (chart[part] ?? []).map((e) => parse(e, phases).phase);
    const [was, is] = [old, from.map((n) => old[n] ?? '')].map((list) => cycle(list, loops));
    if (was !== is) problems.push(`the ${part} lost part of its action: ${was} became ${is}`);
  }

  const upper = (img: Image) => shape(rows(img, 0, floor - LAP_ROWS));
  after.forEach((frame, n) => {
    const original = before[from[n] ?? -1];
    if (!original) return;
    const off = difference(upper(original), upper(frame), 1);
    if (off > SAME_SHAPE)
      problems.push(`frame ${n} is not the pose of original ${from[n]} (${off} px of its shape)`);
    const moved = reach(frame, floor) - reach(original, floor);
    if (Math.abs(moved) > REACH_SLACK)
      problems.push(
        `frame ${n}: the hand reaches ${Math.abs(moved)} px ${moved < 0 ? 'less' : 'more'}`,
      );
  });

  const mouths = after.flatMap((frame, n) => {
    const original = before[from[n] ?? -1];
    const entry = chart['mouth']?.[from[n] ?? -1];
    return original && entry ? [{ n, frame, original, ...parse(entry, MOUTH) }] : [];
  });
  for (const [a, b] of neighbours(mouths, loops)) {
    if (!isBite(a, b)) continue;
    const was = changedPixels(lips(a.original, a), lips(b.original, b));
    const is = changedPixels(lips(a.frame, a), lips(b.frame, b));
    if (is < was * BITE_KEPT)
      problems.push(`the mouth hardly moves from frame ${a.n} to ${b.n}: ${is} px, it was ${was}`);
  }
  return problems;
}
