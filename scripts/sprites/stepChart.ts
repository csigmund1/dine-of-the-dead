/** The step chart: what each foot does in a walk, and whether a refined walk still does it. */
import { cycle, type Chart } from './chart.ts';
import { neighbours } from './compare.ts';
import type { Image } from './image.ts';
import { footprints } from './motionReport.ts';

/**
 * The step chart of a walk's ORIGINAL frames (art/gait/<sprite>.json): per foot and frame, what
 * the foot does and the column of its toe ("planted 48"), or "~" when it is hidden ("swing ~").
 * Written by looking at every enlarged frame, before anything is changed.
 */
export type Gait = Chart;

const PHASES = ['land', 'planted', 'push', 'swing'] as const;
type Phase = (typeof PHASES)[number];
interface Foot {
  phase: Phase;
  toe: number | null;
}

/** A planted toe in the chart must be this close to a footprint in the frame. */
const TOE_SLACK = 2;
/** How much further than in the original a foot may move between two frames, in px. */
const EXTRA_STRIDE = 2;
function parseFoot(entry: string): Foot {
  const [phase, toe] = entry.split(' ');
  const known = PHASES.find((p) => p === phase);
  if (!known || toe === undefined || !(toe === '~' || /^\d+$/.test(toe)))
    throw new Error(`Bad step chart entry "${entry}": use "planted 48" or "swing ~"`);
  return { phase: known, toe: toe === '~' ? null : Number(toe) };
}

const furthest = (feet: Foot[]): number =>
  Math.max(
    0,
    ...neighbours(feet, true).map(([a, b]) =>
      a.toe === null || b.toe === null ? 0 : Math.abs(b.toe - a.toe),
    ),
  );

/** Whether the chart says what the original frames show, and describes a whole walk. */
export function checkGait(gait: Gait, before: Image[], floor: number): string[] {
  const problems: string[] = [];
  const names = Object.keys(gait);
  if (names.length < 2) problems.push('the step chart needs both feet');
  for (const [foot, entries] of Object.entries(gait)) {
    if (entries.length !== before.length) {
      problems.push(
        `the chart has ${entries.length} entries for foot ${foot}, not ${before.length}`,
      );
      continue;
    }
    const feet = entries.map(parseFoot);
    for (const phase of ['planted', 'swing'] as const)
      if (!feet.some((f) => f.phase === phase))
        problems.push(`foot ${foot} is never "${phase}": the chart is not a whole step cycle`);
    feet.forEach(({ phase, toe }, n) => {
      const frame = before[n];
      if (phase !== 'planted' || toe === null || !frame) return;
      const near = footprints(frame, floor).some(
        // Two feet close together make one footprint, so the toe may be inside it.
        ([left, right]) => toe >= left && toe <= right + TOE_SLACK,
      );
      if (!near)
        problems.push(`frame ${n}: the chart has foot ${foot} at ${toe}, nothing is there`);
    });
  }
  before.forEach((_, n) => {
    const standing = names.some((foot) => gait[foot]?.[n] && !gait[foot][n].startsWith('swing'));
    if (!standing) problems.push(`frame ${n}: the chart has no foot on the floor`);
  });
  return problems;
}

const phases = (feet: Foot[]) => feet.map((f) => f.phase);

/** Whether every foot still does everything it did, without skipping. */
export function checkSteps(gait: Gait, from: number[]): string[] {
  return Object.entries(gait).flatMap(([foot, entries]) => {
    const before = entries.map(parseFoot);
    const after = from.flatMap((n) => before[n] ?? []);
    const problems: string[] = [];
    if (cycle(phases(after), true) !== cycle(phases(before), true))
      problems.push(
        `foot ${foot} lost part of its step: ${cycle(phases(before), true)} became ${cycle(phases(after), true)}`,
      );
    const limit = furthest(before) + EXTRA_STRIDE;
    if (furthest(after) > limit)
      problems.push(`foot ${foot} jumps ${furthest(after)} px between frames (limit ${limit})`);
    return problems;
  });
}
