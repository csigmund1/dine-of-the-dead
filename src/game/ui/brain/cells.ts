import {
  STEM,
  skillNode,
  type LinkEnd,
  type NodeSize,
  type SkillNode,
} from '../../../sim/skillNodes';
import type { Point } from '../../iso';
import { picture, type Art } from '../canvasArt';
import { GOLD, INK, type Fill } from '../shelf/pixels';
import type { NodeState } from './brainWords';
import {
  BRONZE,
  DEEP_RED,
  LIGHT_PLUM,
  LOBE_COLORS,
  packed,
  PLUM,
  RED,
  WHITE,
  YELLOW,
} from './colors';
import { seedOf, type Crack } from './cracks';
import { drawIcon, iconPixels } from './icons';
import { placeOf } from './places';

/** The nodes: a hole in the flesh once awake, a ringed disc before that, a knot when far off. */

const RADIUS: Record<NodeSize, number> = { small: 6, medium: 9, big: 13 };
const STEM_RADIUS = 8;
/** Nodes grow a little when you come closer, far less than the brain does. */
export const nodeRadius = (size: NodeSize, zoom: number): number =>
  Math.round(RADIUS[size] * (zoom > 1.7 ? 1.18 : 1));

export function drawDisc(fill: Fill, x: number, y: number, r: number, color: string): void {
  for (let j = -r; j <= r; j++) {
    const half = Math.floor(Math.sqrt(r * r + r * 0.8 - j * j));
    fill(x - half, y + j, 2 * half + 1, 1, color);
  }
}

export interface HoleLook {
  radius: number;
  zoom: number;
  cracks: readonly Crack[];
  /** How far the cracks have run, 0 to 1. */
  reach: number;
  /** The colour round it when it is picked or pointed at. */
  ring: string | null;
}

const RIM = 1.3;
/** The longest crack, in units. */
const CRACKS_REACH = 32;

/** What a hole takes away: the bowl, its cracks and, so an icon never touches the flesh, one pixel round it. */
export function holeShape(
  id: LinkEnd,
  look: Pick<HoleLook, 'radius' | 'zoom' | 'cracks' | 'reach'>,
) {
  const { radius, zoom, cracks, reach } = look;
  const half = Math.ceil(Math.max(radius + 8, 40 * zoom)) + 3;
  const size = 2 * half + 1;
  const gone = new Uint8Array(size * size);
  /** Pixels that must stay dark: those of the icon, and all round it. */
  const dark = new Uint8Array(size * size);
  const take = (x: number, y: number, cells = gone) => {
    const [column, row] = [Math.round(half + x), Math.round(half + y)];
    if (column > 1 && row > 1 && column < size - 2 && row < size - 2)
      cells[row * size + column] = 1;
  };
  const from = placeOf(id);
  for (const { dots, from: start, length, width } of cracks)
    for (const dot of dots) {
      if (dot.d > CRACKS_REACH * reach) break;
      const [x, y] = [(dot.x - from.x) * zoom, (dot.y - from.y) * zoom];
      // Broad where it leaves the bowl, a hair at its end.
      const near = Math.max(0, 1 - Math.max(0, Math.hypot(x, y) - radius) / 5);
      const thin = 1 - (dot.d - start) / length;
      const r =
        Math.max(0, width * Math.min(1.35, zoom) * thin - 0.5) + (start === 0 ? near * 1.3 : 0);
      for (let j = -Math.ceil(r); j <= Math.ceil(r); j++)
        for (let i = -Math.ceil(r); i <= Math.ceil(r); i++)
          if (i * i + j * j <= r * r + 0.3) take(x + i, y + j);
    }
  const seed = seedOf(id);
  for (let j = -radius - 3; j <= radius + 3; j++)
    for (let i = -radius - 3; i <= radius + 3; i++) {
      const edge = radius + 0.7 + Math.sin(Math.atan2(j, i) * 3 + seed) * 0.45;
      if (i * i + j * j < edge * edge) take(i, j);
    }
  if (id !== STEM)
    for (const { x, y } of iconPixels(skillNode(id)))
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          take(x + i, y + j);
          take(x + i, y + j, dark);
        }
  return { half, size, gone, dark };
}

/**
 * A hole's pixels: a bowl whose near wall is in shadow and whose far wall catches the light, and
 * cracks that redden as they thin out. 0 is see-through.
 */
export function holePixels(
  id: LinkEnd,
  look: HoleLook,
): { half: number; size: number; pixels: Uint32Array } {
  const { half, size, gone, dark } = holeShape(id, look);
  const { radius, zoom, ring } = look;
  const pixels = new Uint32Array(size * size);
  const [black, floor, lit] = [packed(INK), packed(PLUM), packed(LIGHT_PLUM)];
  const [wall, thin, lip] = [packed(DEEP_RED), packed(RED), packed('#f09990')];
  const edge = ring ? packed(ring) : 0;
  for (let y = 2; y < size - 2; y++)
    for (let x = 2; x < size - 2; x++) {
      const i = y * size + x;
      const [dx, dy] = [x - half, y - half];
      const d = Math.hypot(dx, dy);
      /** 1 where the light falls on the wall, -1 where the wall is in its own shadow. */
      const tilt = (dx + dy) / (d || 1) / Math.SQRT2;
      const [left, right] = [gone[i - 1] ?? 0, gone[i + 1] ?? 0];
      const [above, below] = [gone[i - size] ?? 0, gone[i + size] ?? 0];
      const round = left + right + above + below;
      if (!gone[i]) {
        if (!round) continue;
        if (edge && d < radius + 4) pixels[i] = edge;
        else if (d < radius + 2.6 && tilt > 0.35) pixels[i] = lip;
        continue;
      }
      const depth = radius + 0.9 - d;
      if (d < radius + RIM) {
        const onWall = depth < 1;
        if (onWall) pixels[i] = tilt > 0.2 ? wall : black;
        else if (depth < 2.4 && tilt > 0.45) pixels[i] = lit;
        else pixels[i] = depth < 2.6 && tilt < -0.2 ? black : floor;
      } else if (round === 4) pixels[i] = black;
      else if (round <= 2 && d > radius + 9 * Math.min(1.4, zoom))
        pixels[i] = round < 2 ? thin : wall;
      else pixels[i] = !below || !right ? wall : black;
      if (dark[i] && pixels[i] === wall) pixels[i] = black;
    }
  return { half, size, pixels };
}

/** Holes are drawn once for every way they look; there are not many at a time. */
const MOST_KEPT = 400;
const kept = new Map<string, { half: number; art: Art }>();
function holeArt(id: LinkEnd, look: HoleLook): { half: number; art: Art } {
  // Steps too small to see, so a zoom on its way does not make a new one for every frame.
  const near = {
    ...look,
    zoom: Math.round(look.zoom * 50) / 50,
    reach: Math.round(look.reach * 20) / 20,
  };
  const key = [id, near.radius, near.zoom, near.reach, near.ring].join();
  const old = kept.get(key);
  if (old) return old;
  if (kept.size >= MOST_KEPT) kept.clear();
  const { half, size, pixels } = holePixels(id, near);
  const art = picture(size, size, (context) => {
    const data = context.createImageData(size, size);
    new Uint32Array(data.data.buffer).set(pixels);
    context.putImageData(data, 0, 0);
  });
  const made = { half, art };
  kept.set(key, made);
  return made;
}

export interface NodeLook extends HoleLook {
  state: NodeState;
  /** Small and not reached yet: it says nothing until it is pressed. */
  knot: boolean;
  /** The lightning has just struck. */
  struck: boolean;
  pressed: boolean;
  /** Where the light on the ring of one that can be bought is, from 0 to 1; null for none. */
  glint: number | null;
}

export function drawNode(
  context: CanvasRenderingContext2D,
  fill: Fill,
  node: SkillNode,
  { x, y }: Point,
  look: NodeLook,
): void {
  const { state, struck, ring } = look;
  const top = y + (look.pressed ? 1 : 0);
  if (state === 'owned' && !struck) {
    const { half, art } = holeArt(node.id, look);
    context.drawImage(art, x - half, top - half);
    drawIcon(fill, node, x, top, 'full');
  } else if (look.knot) drawKnot(fill, x, top, ring);
  else drawRinged(fill, node, x, top, look);
}

function drawKnot(fill: Fill, x: number, y: number, ring: string | null): void {
  if (ring) drawDisc(fill, x, y, 5, ring);
  drawDisc(fill, x, y, 4, INK);
  drawDisc(fill, x, y, 3, '#595347');
  drawDisc(fill, x, y, 2, '#1d1b1f');
  fill(x, y, 1, 1, RED);
}

/** Not awake yet: a disc in a ring that says whether it is in reach. */
export function drawRinged(
  fill: Fill,
  node: SkillNode,
  x: number,
  y: number,
  {
    state,
    struck,
    ring,
    radius: r,
    glint,
  }: Pick<NodeLook, 'state' | 'struck' | 'ring' | 'radius' | 'glint'>,
): void {
  const inReach = state === 'ok';
  const rim = struck ? GOLD : inReach ? YELLOW : state === 'notEnoughBrains' ? BRONZE : '#41454d';
  const disc = struck ? WHITE : inReach ? LOBE_COLORS[node.lobe].deep : '#1d1b1f';
  if (ring) drawDisc(fill, x, y, r + 3, ring);
  drawDisc(fill, x, y, r + 2, INK);
  drawDisc(fill, x, y, r + 1, rim);
  if (inReach && !struck) drawDisc(fill, x + 1, y + 1, r, '#b98550');
  drawDisc(fill, x, y, r, INK);
  drawDisc(fill, x, y, r - 1, disc);
  if (inReach && glint !== null && glint < 1.05)
    for (let k = 0; k < 5; k++) {
      const angle = -0.8 + glint * 6.28 + k * 0.12;
      const [dx, dy] = [Math.cos(angle) * (r + 1), Math.sin(angle) * (r + 1)];
      fill(Math.round(x + dx), Math.round(y + dy), 1, 1, WHITE);
    }
  // Here too an icon that reaches the ring keeps one dark pixel between them.
  const inside = (r - 1) ** 2 + (r - 1) * 0.8;
  for (const dot of iconPixels(node))
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++)
        if ((dot.x + i) ** 2 + (dot.y + j) ** 2 > inside)
          fill(x + dot.x + i, y + dot.y + j, 1, 1, INK);
  drawIcon(
    fill,
    node,
    x,
    y,
    struck || inReach ? 'full' : state === 'notEnoughBrains' ? 'dull' : 'dark',
  );
}

/** The mark where the nerves come up: the one that is not a picture of anything bought. */
const STEM_MARK = [
  [0, -5, 1, 4],
  [-1, -4, 3, 1],
  [-3, -1, 7, 1],
  [-4, 0, 1, 3],
  [4, 0, 1, 3],
  [-2, 1, 1, 4],
  [0, 1, 1, 5],
  [2, 1, 1, 4],
] as const;

export function drawStem(
  context: CanvasRenderingContext2D,
  fill: Fill,
  { x, y }: Point,
  zoom: number,
  cracks: readonly Crack[],
): void {
  const { half, art } = holeArt(STEM, { radius: STEM_RADIUS, zoom, cracks, reach: 1, ring: null });
  context.drawImage(art, x - half, y - half);
  for (const [i, j, w, h] of STEM_MARK) fill(x + i, y + j, w, h, '#d8504a');
}
