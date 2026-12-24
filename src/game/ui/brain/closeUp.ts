import {
  LOBE_NAMES,
  LOBES,
  SKILL_NODES,
  skillNode,
  STEM,
  type SkillNode,
} from '../../../sim/skillNodes';
import type { Point } from '../../iso';
import { clamp, easeOut } from '../easing';
import { drawText, textWidth } from '../shelf/font';
import { GOLD, INK, PAPER, type Rect } from '../shelf/pixels';
import { hasLanded } from './brainMotion';
import { spokenNode } from './brainWords';
import { onScreen } from './camera';
import { drawNode, drawStem, nodeRadius } from './cells';
import { BRONZE, DUST, LOBE_COLORS } from './colors';
import { drawNerve, type NerveState } from './cracks';
import { bentLine, LABEL_PLACES, LATER_PLACE, NERVES, stepsTo } from './places';
import { lobeCount, nerveLine, screenPlace, shownState, wayLine, type Scene } from './scene';
import { drawCharge, drawSplinters, isStruck } from './strike';
import { drawThought } from './thoughts';

/** Close enough to see the nodes: the web over the flesh, with a button over every node. */

/** How far outside the picture something can still reach into it. */
const REACHES_IN = 30;
/** How long the cracks take to run out of a node that has woken. */
const CRACKING_MS = 700;
/** A ring's light goes round once in this time, a little later for every step from the stem. */
const GLINT_MS = 3600;
const GLINT_LATER_MS = 90;

const LAYERS: readonly NerveState[] = ['closed', 'open', 'owned'];

export function drawCloseUp(scene: Scene, covered: readonly Rect[]): void {
  const { context, fill, motion, layout } = scene;
  const { strike, camera } = motion;
  drawNerves(scene);
  drawLater(scene);
  drawStem(context, fill, screenPlace(scene, STEM), camera.zoom, scene.cracksOf(STEM));
  if (motion.thought && !strike) drawThought(scene, motion.thought);
  if (strike) drawCharge(fill, strike, wayLine(scene, strike.path));
  for (const lobe of LOBES) {
    const { x, y } = onScreen(layout, camera, LABEL_PLACES[lobe]);
    [LOBE_NAMES[lobe], lobeCount(scene, lobe)].forEach((text, i) => {
      const color = i === 0 ? PAPER : LOBE_COLORS[lobe].light;
      const left = Math.round(x - textWidth(text) / 2);
      drawText(fill, text, left, y - 10 + i * 10, color, { outline: INK });
    });
  }
  const { selected } = scene;
  const nodes = SKILL_NODES.filter(({ id }) => stepsTo(id) <= motion.grown);
  // The picked one last, so nothing lies over its ring.
  for (const node of nodes.sort((a, b) => Number(a.id === selected) - Number(b.id === selected)))
    drawOne(scene, node, covered);
  if (strike && hasLanded(strike)) {
    const { size } = skillNode(strike.id);
    drawSplinters(fill, strike, screenPlace(scene, strike.id), nodeRadius(size, camera.zoom));
  }
}

const inSight = ({ x, y }: Point, { w, h }: { w: number; h: number }, margin: number): boolean =>
  x > -margin && y > -margin && x < w + margin && y < h + margin;

function drawNerves(scene: Scene): void {
  const { fill, awake, layout, motion } = scene;
  const { screen } = layout;
  const shown = NERVES.filter(
    ({ a, b }) =>
      Math.max(stepsTo(a), stepsTo(b)) <= motion.grown &&
      [a, b].some((id) => inSight(screenPlace(scene, id), screen, REACHES_IN)),
  ).map((nerve) => {
    const ends = [nerve.a, nerve.b].filter((id) => awake.has(id)).length;
    return { nerve, state: LAYERS[ends] ?? 'closed' };
  });
  for (const layer of LAYERS)
    for (const { nerve, state } of shown)
      if (state === layer) drawNerve(fill, nerveLine(scene, nerve), state, nerve.seed);
}

/** A nerve that leaves the brain beside the Dinner Bell and stops: something is coming. */
function drawLater(scene: Scene): void {
  const { fill, layout, motion } = scene;
  if (motion.grown <= stepsTo('street-big')) return;
  const { x, y } = onScreen(layout, motion.camera, LATER_PLACE);
  const trace = bentLine(screenPlace(scene, 'street-big'), { x, y }, 3);
  for (const dot of trace) fill(dot.x, dot.y, 1, 1, INK);
  trace.forEach((dot, i) => i % 4 < 2 && fill(dot.x, dot.y - 1, 1, 1, BRONZE));
  const text = '???';
  const w = textWidth(text);
  const left = x - (w >> 1);
  fill(left - 3, y - 6, w + 6, 12, INK);
  fill(left - 2, y - 5, w + 4, 10, '#1d1b1f');
  drawText(fill, text, left, y - 3, '#a7a5a3');
}

function drawOne(scene: Scene, node: SkillNode, covered: readonly Rect[]): void {
  const { context, fill, tags, touched, layout, motion, selected, still } = scene;
  const { screen, scale } = layout;
  const { id, size } = node;
  const place = screenPlace(scene, id);
  if (!inSight(place, screen, REACHES_IN)) return;
  const state = shownState(scene, id);
  const { zoom } = motion.camera;
  const radius = nodeRadius(size, zoom);
  const strike = motion.strike?.id === id ? motion.strike : null;
  const cracking = strike ? clamp((strike.ms - strike.landsMs) / CRACKING_MS) : 1;
  drawNode(context, fill, node, place, {
    state,
    radius,
    zoom,
    cracks: state === 'owned' ? scene.cracksOf(id) : [],
    reach: strike ? Math.max(0.15, easeOut(cracking)) : 1,
    knot: size === 'small' && state === 'notJoined',
    struck: strike !== null && isStruck(strike),
    pressed: touched.pressed === id,
    ring:
      touched.focused === id
        ? GOLD
        : selected === id
          ? PAPER
          : touched.hovered === id
            ? DUST
            : null,
    glint:
      still || motion.strike ? null : ((motion.ms + stepsTo(id) * GLINT_LATER_MS) % GLINT_MS) / 500,
  });
  const half = Math.max(radius + 1, Math.ceil(38 / scale) / 2);
  const { x, y } = place;
  const free = (rect: Rect) =>
    x <= rect.x - 4 || x >= rect.x + rect.w + 4 || y <= rect.y - 4 || y >= rect.y + rect.h + 4;
  if (!inSight(place, screen, -5) || !covered.every(free)) return;
  // A screen reader hears what is so, also while the lightning is on its way.
  tags.press(
    { id, name: spokenNode(node, scene.status.stateOf(id)), onPress: () => scene.onPick(id) },
    {
      x: clamp(x - half, 0, screen.w - 2 * half),
      y: clamp(y - half, 0, screen.h - 2 * half),
      w: 2 * half,
      h: 2 * half,
    },
  );
}
