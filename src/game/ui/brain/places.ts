import {
  LOBES,
  neighbours,
  NODE_LINKS,
  SKILL_NODES,
  skillNode,
  STEM,
  type LinkEnd,
  type Lobe,
  type LobeSlot,
  type NodeId,
} from '../../../sim/skillNodes';
import type { Point } from '../../iso';
import { lerp } from '../easing';

/**
 * Where the skill tree's nodes are on the brain, in its own units: the stem at 0, 0, the front of
 * the brain up. Pure. The folds were traced round these places: see art/final/brain/README.md
 * before moving one.
 */

/** Half the brain's width and height. */
export const BRAIN_HALF = { w: 122, h: 158 };

/** One lobe's places, from the stem out; the other three mirror it. */
interface LobePlan {
  1: Point;
  2: Point;
  /** The arm along the split between the brain's halves, and the one along its side. */
  inner: ArmPlan;
  outer: ArmPlan;
  big: Point;
  later: Point;
  label: Point;
}
/** Two small nodes, a medium one and two more small ones. */
type ArmPlan = readonly [Point, Point, Point, Point, Point];

const at = (x: number, y: number): Point => ({ x, y });
const PLAN: LobePlan = {
  1: at(16, 21),
  2: at(33, 41),
  inner: [at(27, 62), at(30, 85), at(26, 108), at(34, 128), at(55, 126)],
  outer: [at(55, 32), at(76, 30), at(75, 53), at(79, 75), at(77, 96)],
  big: at(54, 101),
  later: at(79, 118),
  label: at(51, 66),
};
const LEFT_ARM: readonly LobeSlot[] = [3, 4, 'left', 7, 8];
const RIGHT_ARM: readonly LobeSlot[] = [5, 6, 'right', 9, 10];

/** Which way each lobe lies from the stem. */
export const LOBE_SIDE: Record<Lobe, Point> = {
  kitchen: at(-1, -1),
  service: at(1, -1),
  dining: at(1, 1),
  street: at(-1, 1),
};

/** Puts a place of the plan in its lobe. A real brain is narrower in front than behind. */
function inLobe(lobe: Lobe, place: Point): Point {
  const side = LOBE_SIDE[lobe];
  const [x, y] = [side.x * place.x, side.y * place.y];
  return at(Math.round(x * 1.26 * (1 + 0.05 * (y / 120))), Math.round(y * 0.95));
}

function placeNodes(): Map<LinkEnd, Point> {
  const places = new Map<LinkEnd, Point>([[STEM, at(0, 0)]]);
  LOBES.forEach((lobe, i) => {
    // The lobes go clockwise, so the right arm lies along the split in every other one.
    const [left, right] = i % 2 === 0 ? [PLAN.outer, PLAN.inner] : [PLAN.inner, PLAN.outer];
    for (const slot of [1, 2, 'big'] as const)
      places.set(`${lobe}-${slot}`, inLobe(lobe, PLAN[slot]));
    for (const [slots, arm] of [
      [LEFT_ARM, left],
      [RIGHT_ARM, right],
    ] as const)
      arm.forEach((place, n) => {
        const slot = slots[n];
        if (slot) places.set(`${lobe}-${slot}`, inLobe(lobe, place));
      });
  });
  LOBES.forEach((lobe, i) => {
    const from = placeOfIn(places, `${lobe}-6`);
    const to = placeOfIn(places, `${LOBES[(i + 1) % LOBES.length] ?? lobe}-4`);
    const between = (t: number) =>
      at(Math.round(lerp(from.x, to.x, t)), Math.round(lerp(from.y, to.y, t)));
    places.set(`${lobe}-bridgeA`, between(1 / 3));
    places.set(`${lobe}-bridgeB`, between(2 / 3));
  });
  return places;
}

function placeOfIn(places: ReadonlyMap<LinkEnd, Point>, id: LinkEnd): Point {
  const place = places.get(id);
  if (!place) throw new Error(`No place on the brain for ${id}`);
  return place;
}

const NODE_PLACES: ReadonlyMap<LinkEnd, Point> = placeNodes();
export const placeOf = (id: LinkEnd): Point => placeOfIn(NODE_PLACES, id);

const perLobe = (place: Point) =>
  Object.fromEntries(LOBES.map((lobe) => [lobe, inLobe(lobe, place)])) as Record<Lobe, Point>;
/** The middle of each lobe's name. */
export const LABEL_PLACES = perLobe(PLAN.label);
/** The "???" beside the Dinner Bell, for a later version's rare zombies. */
export const LATER_PLACE = inLobe('street', PLAN.later);

/** The smallest box round a lobe's nodes and the brain's middle line, with room for its cells. */
export function lobeBox(lobe: Lobe): { middle: Point; w: number; h: number } {
  const places = SKILL_NODES.filter(({ id }) => id.startsWith(`${lobe}-`) && !isBridge(id)).map(
    ({ id }) => placeOf(id),
  );
  const xs = [0, ...places.map(({ x }) => x)];
  const ys = places.map(({ y }) => y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  return {
    middle: at((left + right) / 2, (top + bottom) / 2),
    w: right - left + 24,
    h: bottom - top + 32,
  };
}

const isBridge = (id: NodeId): boolean => id.includes('bridge');

/** The nodes of a lobe that count towards it being whole. */
export const lobeNodes = (lobe: Lobe): NodeId[] =>
  SKILL_NODES.filter((node) => node.lobe === lobe && !isBridge(node.id)).map(({ id }) => id);

export const joinedTo = (id: LinkEnd): LinkEnd[] =>
  id === STEM ? LOBES.map((lobe): LinkEnd => `${lobe}-1`) : neighbours(id);

/** A nerve between two nodes. `seed` gives it its own bends. */
export interface Nerve {
  a: LinkEnd;
  b: LinkEnd;
  lobe: Lobe;
  seed: number;
}
export const NERVES: readonly Nerve[] = NODE_LINKS.map(([a, b], seed) => {
  const own = a === STEM ? b : a;
  return { a, b, seed, lobe: own === STEM ? 'kitchen' : skillNode(own).lobe };
});

/** The way from one place to another, bent a little, as pixels. */
export function bentLine(a: Point, b: Point, seed: number): Point[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = Math.hypot(dx, dy) || 1;
  const bend = (((seed * 37) % 5) - 2) * 1.6;
  const over = at((a.x + b.x) / 2 - (dy / length) * bend, (a.y + b.y) / 2 + (dx / length) * bend);
  const dots: Point[] = [];
  const count = Math.ceil(length * 1.6);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const on = (from: number, by: number, to: number) =>
      Math.round((1 - t) ** 2 * from + 2 * (1 - t) * t * by + t * t * to);
    const dot = at(on(a.x, over.x, b.x), on(a.y, over.y, b.y));
    const last = dots.at(-1);
    if (last?.x !== dot.x || last.y !== dot.y) dots.push(dot);
  }
  return dots;
}

/** How many nerves away from the stem everything is. */
const STEPS: ReadonlyMap<LinkEnd, number> = (() => {
  const steps = new Map<LinkEnd, number>([[STEM, 0]]);
  for (const [here, step] of steps)
    // a Map also visits what is added on the way
    for (const next of joinedTo(here)) if (!steps.has(next)) steps.set(next, step + 1);
  return steps;
})();
export const stepsTo = (id: LinkEnd): number => STEPS.get(id) ?? 0;

/** The shortest way from the stem to a node over nodes that `passes` lets through. */
export function route(to: LinkEnd, passes: (id: LinkEnd) => boolean): LinkEnd[] {
  const from = new Map<LinkEnd, LinkEnd | null>([[STEM, null]]);
  for (const here of from.keys()) {
    if (here === to) break;
    for (const next of joinedTo(here))
      if (!from.has(next) && (next === to || passes(next))) from.set(next, here);
  }
  const path: LinkEnd[] = [];
  for (let id: LinkEnd | null | undefined = from.has(to) ? to : null; id; id = from.get(id))
    path.unshift(id);
  return path;
}
