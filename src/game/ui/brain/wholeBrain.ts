import { LOBE_NAMES, LOBES, SKILL_NODES, STEM, type NodeSize } from '../../../sim/skillNodes';
import { drawText, textWidth } from '../shelf/font';
import { GOLD, INK, PAPER } from '../shelf/pixels';
import { onScreen } from './camera';
import { drawDisc } from './cells';
import { BRONZE, LOBE_COLORS, RED, WHITE } from './colors';
import { BRAIN_HALF, LABEL_PLACES, LOBE_SIDE, NERVES, stepsTo } from './places';
import { lobeCount, nerveLine, screenPlace, shownState, type Scene } from './scene';
import { drawThought } from './thoughts';

/** The whole brain from further off: four parts to choose from, and the nodes as small lights. */

const LIGHT_SIZE: Record<NodeSize, number> = { small: 1, medium: 2, big: 4 };
/** A bold name wider than this goes on two lines. */
const WIDEST_NAME = 60;

export function drawWholeBrain(scene: Scene): void {
  const { fill, awake, motion } = scene;
  const hasGrown = (id: Parameters<typeof stepsTo>[0]) => stepsTo(id) <= motion.grown;
  for (const nerve of NERVES) {
    const { a, b, lobe } = nerve;
    if (!awake.has(a) || !awake.has(b) || !hasGrown(a) || !hasGrown(b)) continue;
    const line = nerveLine(scene, nerve);
    for (const { x, y } of line) fill(x - 1, y - 1, 3, 3, INK);
    for (const { x, y } of line) fill(x, y, 1, 1, LOBE_COLORS[lobe].main);
  }
  for (const node of SKILL_NODES) if (hasGrown(node.id)) drawLight(scene, node);
  const stem = screenPlace(scene, STEM);
  drawDisc(fill, stem.x, stem.y, 4, INK);
  drawDisc(fill, stem.x, stem.y, 3, RED);
  drawDisc(fill, stem.x, stem.y, 2, '#d8504a');
  if (motion.thought) drawThought(scene, motion.thought);
  drawParts(scene);
}

function drawLight(scene: Scene, { id, size, lobe }: (typeof SKILL_NODES)[number]): void {
  const { fill, layout } = scene;
  const { x, y } = screenPlace(scene, id);
  const state = shownState(scene, id);
  const farOff = size === 'small' && state === 'notJoined';
  const r = LIGHT_SIZE[size] + (layout.low || farOff ? 0 : 1);
  const color = {
    owned: LOBE_COLORS[lobe].main,
    ok: GOLD,
    notEnoughBrains: BRONZE,
    notJoined: '#66543c',
  }[state];
  drawDisc(fill, x, y, r + 1, INK);
  drawDisc(fill, x, y, r, color);
  if (state === 'owned' || state === 'ok') fill(x - 1, y - 1, 1, 1, WHITE);
}

/** Each lobe's name and how much of it is awake; its whole quarter can be pressed. */
function drawParts(scene: Scene): void {
  const { fill, tags, layout, motion, onLobe } = scene;
  const stem = screenPlace(scene, STEM);
  const { zoom } = motion.camera;
  const [w, h] = [BRAIN_HALF.w * zoom, BRAIN_HALF.h * zoom];
  for (const lobe of LOBES) {
    const { x, y } = onScreen(layout, motion.camera, LABEL_PLACES[lobe]);
    const name = LOBE_NAMES[lobe];
    const count = lobeCount(scene, lobe);
    const lines = textWidth(name, true) > WIDEST_NAME ? name.split(' ') : [name];
    const top = y - 5 - lines.length * 5;
    lines.forEach((line, i) => {
      const left = Math.round(x - textWidth(line, true) / 2);
      drawText(fill, line, left, top + i * 10, PAPER, { bold: true, outline: INK });
    });
    const left = Math.round(x - textWidth(count) / 2);
    const color = LOBE_COLORS[lobe].light;
    drawText(fill, count, left, top + lines.length * 10, color, { outline: INK });
    const side = LOBE_SIDE[lobe];
    tags.press(
      {
        id: lobe,
        name: `${name}, ${count.replace('/', ' of ')} awake, look closer`,
        onPress: () => onLobe(lobe),
      },
      { x: side.x < 0 ? stem.x - w : stem.x, y: side.y < 0 ? stem.y - h : stem.y, w, h },
    );
  }
}
