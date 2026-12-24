import { STEM, type LinkEnd, type Lobe, type NodeId } from '../../../sim/skillNodes';
import type { Point } from '../../iso';
import type { Fill } from '../shelf/pixels';
import type { Tags, Touched } from '../tags';
import type { BrainMotion } from './brainMotion';
import type { BrainStatus, NodeState } from './brainWords';
import { onScreen, type BrainLayout } from './camera';
import type { Crack } from './cracks';
import { bentLine, joinedTo, lobeNodes, NERVES, placeOf, type Nerve } from './places';

/** Everything a part of the brain screen needs to draw itself. */
export interface Scene {
  context: CanvasRenderingContext2D;
  fill: Fill;
  tags: Tags;
  touched: Touched;
  layout: BrainLayout;
  motion: BrainMotion;
  status: BrainStatus;
  /** What shows as awake: what is owned, less a node the lightning is still on its way to. */
  awake: ReadonlySet<LinkEnd>;
  selected: NodeId | null;
  /** Nothing moves by itself. */
  still: boolean;
  cracksOf: (id: LinkEnd) => readonly Crack[];
  onPick: (id: NodeId) => void;
  onLobe: (lobe: Lobe) => void;
}

/** How a node shows: as the sim says, but what a strike changes waits until it has landed. */
export function shownState(
  { awake, status }: Pick<Scene, 'awake' | 'status'>,
  id: NodeId,
): NodeState {
  if (awake.has(id)) return 'owned';
  const state = status.stateOf(id);
  if (state === 'owned') return 'ok'; // the lightning is on its way
  return joinedTo(id).some((next) => next === STEM || awake.has(next)) ? state : 'notJoined';
}

export const screenPlace = (
  { layout, motion }: Pick<Scene, 'layout' | 'motion'>,
  id: LinkEnd,
): Point => onScreen(layout, motion.camera, placeOf(id));

export const nerveLine = (
  scene: Pick<Scene, 'layout' | 'motion'>,
  { a, b, seed }: Nerve,
): Point[] => bentLine(screenPlace(scene, a), screenPlace(scene, b), seed);

/** The pixels along a way from node to node. */
export function wayLine(
  scene: Pick<Scene, 'layout' | 'motion'>,
  path: readonly LinkEnd[],
): Point[] {
  return path.slice(1).flatMap((to, i) => {
    const from = path[i];
    const nerve = NERVES.find(({ a, b }) => (a === from && b === to) || (a === to && b === from));
    if (!nerve) return [];
    const line = nerveLine(scene, nerve);
    return nerve.a === from ? line : line.reverse();
  });
}

/** "7/13": how much of a lobe is awake. */
export const lobeCount = ({ awake }: Pick<Scene, 'awake'>, lobe: Lobe): string => {
  const nodes = lobeNodes(lobe);
  return `${nodes.filter((id) => awake.has(id)).length}/${nodes.length}`;
};
