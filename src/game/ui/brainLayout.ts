import {
  BRIDGE_SLOTS,
  LOBE_SLOTS,
  LOBES,
  STEM,
  type LinkEnd,
  type Lobe,
  type LobeSlot,
} from '../../sim/skillNodes';
import type { Point } from '../iso';

/** Where the skill tree's nodes are drawn, in the brain screen's own units. Pure. */

/** The drawing's visible area, with the stem at (0, 0). */
export const BRAIN_BOX = { x: -500, y: -385, width: 1000, height: 770 };

/** How much wider than tall the brain is. */
const STRETCH = 1.32;

/** Which way each lobe points from the stem: clockwise from the top left, as LOBES is listed. */
const OUTWARD: Record<Lobe, Point> = {
  kitchen: { x: -1, y: -1 },
  service: { x: 1, y: -1 },
  dining: { x: 1, y: 1 },
  street: { x: -1, y: 1 },
};

/** A place in a lobe: how far `out` from the stem, and how far `across`, clockwise being positive. */
interface LobePlace {
  out: number;
  across: number;
}

const SLOT_PLACES: Record<LobeSlot, LobePlace> = {
  1: { out: 92, across: 0 },
  2: { out: 156, across: 0 },
  3: { out: 196, across: -66 },
  4: { out: 224, across: -134 },
  left: { out: 304, across: -158 },
  7: { out: 360, across: -108 },
  8: { out: 394, across: -52 },
  5: { out: 196, across: 66 },
  6: { out: 224, across: 134 },
  right: { out: 304, across: 158 },
  9: { out: 360, across: 108 },
  10: { out: 394, across: 52 },
  big: { out: 318, across: 0 },
};

/** Half of a lobe's outline, from the stem outwards; the other half mirrors it. */
const OUTLINE: readonly LobePlace[] = [
  { out: 34, across: 0 },
  { out: 92, across: 76 },
  { out: 164, across: 148 },
  { out: 232, across: 206 },
  { out: 316, across: 208 },
  { out: 396, across: 148 },
  { out: 438, across: 70 },
  { out: 448, across: 0 },
];

/** The folds drawn on every lobe, as lines. */
const FOLDS: readonly (readonly LobePlace[])[] = [
  [
    { out: 250, across: -196 },
    { out: 262, across: -110 },
    { out: 318, across: -92 },
    { out: 330, across: -40 },
  ],
  [
    { out: 250, across: 196 },
    { out: 258, across: 104 },
    { out: 300, across: 84 },
    { out: 372, across: 76 },
  ],
  [
    { out: 120, across: -92 },
    { out: 150, across: -50 },
    { out: 212, across: -26 },
    { out: 250, across: -56 },
  ],
  [
    { out: 124, across: 92 },
    { out: 152, across: 40 },
    { out: 204, across: 22 },
    { out: 238, across: 60 },
  ],
  [
    { out: 436, across: 34 },
    { out: 400, across: 12 },
    { out: 382, across: 0 },
    { out: 396, across: -22 },
  ],
];

function placeInLobe(lobe: Lobe, { out, across }: LobePlace): Point {
  const { x, y } = OUTWARD[lobe];
  // Turning a screen direction (x, y) a quarter clockwise gives (-y, x).
  return {
    x: Math.SQRT1_2 * (out * x - across * y) * STRETCH,
    y: Math.SQRT1_2 * (out * y + across * x),
  };
}

const between = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Where every node, and the stem, is drawn. */
export const NODE_PLACES: ReadonlyMap<LinkEnd, Point> = new Map<LinkEnd, Point>([
  [STEM, { x: 0, y: 0 }],
  ...LOBES.flatMap((lobe, i): [LinkEnd, Point][] => {
    const next = LOBES[(i + 1) % LOBES.length] ?? lobe;
    const from = placeInLobe(lobe, SLOT_PLACES[6]);
    const to = placeInLobe(next, SLOT_PLACES[4]);
    return [
      ...LOBE_SLOTS.map((slot): [LinkEnd, Point] => [
        `${lobe}-${slot}`,
        placeInLobe(lobe, SLOT_PLACES[slot]),
      ]),
      ...BRIDGE_SLOTS.map((slot, n): [LinkEnd, Point] => [
        `${lobe}-${slot}`,
        between(from, to, (n + 1) / (BRIDGE_SLOTS.length + 1)),
      ]),
    ];
  }),
]);

/** The "???" beside the Dinner Bell, for a later version's rare zombies. */
export const LATER_PLACE: Point = placeInLobe('street', { out: 262, across: -38 });

/** A lobe's outline as points round it. */
export function lobeOutline(lobe: Lobe): Point[] {
  const back = OUTLINE.slice(1, -1).reverse();
  const places = [...OUTLINE, ...back.map(({ out, across }) => ({ out, across: -across }))];
  return places.map((place) => placeInLobe(lobe, place));
}

/** The middle of a lobe's outer edge, where its name goes. */
export const lobeLabelPlace = (lobe: Lobe): Point => placeInLobe(lobe, { out: 236, across: 0 });

/** The folds on a lobe, each as points along it. */
export const lobeFolds = (lobe: Lobe): Point[][] =>
  FOLDS.map((fold) => fold.map((place) => placeInLobe(lobe, place)));

/**
 * An SVG path that runs smoothly through `points`: a loop back to the first one if `closed`,
 * otherwise a line from the first to the last.
 */
export function smoothPath(points: readonly Point[], closed: boolean): string {
  const n = points.length;
  const index = (i: number): number => (closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i)));
  const at = (i: number): Point => points[index(i)] ?? { x: 0, y: 0 };
  const text = (p: Point): string => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  // Catmull-Rom: each stretch leaves and arrives along the line between its neighbours.
  const handle = (p: Point, before: Point, after: Point): Point => ({
    x: p.x + (after.x - before.x) / 6,
    y: p.y + (after.y - before.y) / 6,
  });
  const curves = points.slice(0, closed ? n : n - 1).map((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return `C ${text(handle(b, a, c))} ${text(handle(c, d, b))} ${text(c)}`;
  });
  return `M ${text(at(0))} ${curves.join(' ')}${closed ? ' Z' : ''}`;
}
