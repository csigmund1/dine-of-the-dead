import type { LinkEnd } from '../../../sim/skillNodes';
import { GOLD } from '../shelf/pixels';
import type { Thought } from './brainMotion';
import { showsCells } from './camera';
import { WHITE } from './colors';
import { wayLine, type Scene } from './scene';

/** The nodes a thought is passing, whose flesh brightens. */
export const passing = ({ path, t }: Thought): LinkEnd[] =>
  path.filter((_, i) => Math.abs(t * (path.length - 1) - i) < 0.6);

/** A thought running along the nerves. Over sleeping ones it is only a dull glimmer. */
export function drawThought(scene: Scene, { path, t }: Thought): void {
  const { fill, awake, layout, motion } = scene;
  const line = wayLine(scene, path);
  const head = Math.floor(t * (line.length - 1));
  const next = path[Math.min(path.length - 1, Math.ceil(t * (path.length - 1)))];
  const bright = next !== undefined && awake.has(next);
  const near = showsCells(layout, motion.camera);
  for (let i = 0; i < (near ? 7 : 4); i++) {
    const dot = line[head - i];
    if (!dot) continue;
    const size = near && i < 3 ? 3 : 2;
    const color = bright ? (i < 3 ? WHITE : GOLD) : i < 2 ? '#eb9cb4' : '#9a6a9e';
    fill(dot.x - (near ? 1 : 0), dot.y - (near ? 1 : 0), size, size, color);
  }
}
