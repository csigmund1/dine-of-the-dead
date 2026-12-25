/**
 * What a part of the body (a foot, a hand, the mouth) does in each ORIGINAL frame of an animation:
 * art/gait/<sprite>.json, one entry per frame.
 */
export type Chart = Record<string, string[]>;

/** The phases one after another, repeats taken out. A loop may start anywhere, so it is turned to a fixed start. */
export function cycle(phases: string[], loops: boolean): string {
  const runs = phases.filter((p, i) => (i === 0 && !loops) || p !== phases.at(i - 1));
  if (!loops) return runs.join(' → ');
  const turns = runs.map((_, i) => [...runs.slice(i), ...runs.slice(0, i)].join(' → '));
  return turns.sort().at(0) ?? phases.at(0) ?? '';
}
