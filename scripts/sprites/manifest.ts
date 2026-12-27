/**
 * The sprite manifest (art/sprites.json) and frame file names.
 *
 * Frames are named `<animation>-<direction>-<index>.png` (or `<animation>-<index>.png`
 * for a sprite without directions), indexes counting from 0.
 */
import type { SpriteKind } from '../../src/game/spriteIndex.ts';

interface Point {
  x: number;
  y: number;
}

export interface SpriteSpec {
  /** Characters get the figure and anchor checks; objects only size and palette. */
  kind: SpriteKind;
  /** Approved asset folders under art/final. Legacy and draft entries use art/sprites/<name>. */
  sourceFolders?: string[];
  /** Every frame's size in px. */
  frame: { w: number; h: number };
  /**
   * Where the sprite stands, in pixel-edge coordinates: {16, 30} is the bottom edge of row 29,
   * between columns 15 and 16. A character's feet are the pixels just above it.
   */
  anchor: Point;
  /** A character figure's expected size in px, [min, max]; outside it only warns. */
  figure?: { w: [number, number]; h: [number, number] };
  /** How far the feet's middle may sit from the anchor, sideways, in px (default 3). A walk whose
   * torso stays centred may let its feet swing a little further, as a stride does. */
  anchorSlackX?: number;
  /**
   * Colours (palette hex, no #) found only in a prop that moves on its own, such as a ball being
   * bounced. The prop is left out when the figure's feet and size are measured.
   */
  propColors?: string[];
  /** Directions that are drawn (others are mirrors). Omit for a sprite without facings. */
  directions?: string[];
  /**
   * Further directions an animation may be drawn in but need not be (furniture: only the chair
   * has back views, `ne` and `nw`).
   */
  optionalDirections?: string[];
  /** Playback speed per animation (without direction), where it differs from the default. */
  fps?: Record<string, number>;
  /**
   * Animations (without direction) that play once and stop; all others loop. (The worker's `place`
   * is neither: the game shows its frames one by one, timed by the sim's handling.)
   */
  playOnce?: string[];
  /**
   * Animations (without direction) of a character sitting (the zombie's `sit` and `eat`): the art sits
   * on the chair from the floor up, its feet on the chair tile, so the feet-on-the-anchor and size
   * checks skip them.
   */
  seated?: string[];
  /**
   * Candidates for review: packed and shown on /sprites.html, never loaded by the game, and an
   * animation drawn in only some directions only warns.
   */
  draft?: boolean;
}

export type Manifest = Record<string, SpriteSpec>;

/** Every direction a sprite's frames may be named with: required and optional. */
export const namedDirections = (spec: SpriteSpec): string[] | undefined =>
  spec.directions && [...spec.directions, ...(spec.optionalDirections ?? [])];

export function parseManifest(text: string): Manifest {
  const json = JSON.parse(text) as { sprites?: Manifest };
  if (!json.sprites || typeof json.sprites !== 'object')
    throw new Error('Manifest needs "sprites"');
  return json.sprites;
}

interface FrameName {
  /** Animation plus direction, e.g. "walk-se": one row of the sheet. */
  animation: string;
  /** Animation without the direction, e.g. "walk": what the frame-count rules apply to. */
  base: string;
  direction: string | null;
  index: number;
}

/** Splits a frame file's name (without .png) into its parts, or null if it doesn't fit. */
export function parseFrameName(stem: string, directions: string[] = []): FrameName | null {
  const m = /^(.+)-(\d+)$/.exec(stem);
  if (!m) return null;
  const [, animation = '', digits] = m;
  const index = Number(digits);
  const dash = animation.lastIndexOf('-');
  const last = dash < 0 ? '' : animation.slice(dash + 1);
  if (directions.includes(last)) {
    return { animation, base: animation.slice(0, dash), direction: last, index };
  }
  return { animation, base: animation, direction: null, index };
}

/** One row of a sheet: an animation in one direction, its frames in index order. */
export interface FrameGroup {
  animation: string;
  base: string;
  direction: string | null;
  indexes: number[];
  /** Frame names (file names without .png), in the order of `indexes`. */
  stems: string[];
}

/**
 * Groups frame names into animations, sorted by name. Names that don't fit — no index, or no
 * direction on a sprite that has directions — are returned in `badNames`.
 */
export function groupFrames(
  stems: Iterable<string>,
  directions?: string[],
): { groups: FrameGroup[]; badNames: string[] } {
  const byAnimation = new Map<
    string,
    FrameName & { frames: Array<{ stem: string; index: number }> }
  >();
  const badNames: string[] = [];
  for (const stem of stems) {
    const name = parseFrameName(stem, directions);
    if (!name || (directions && name.direction === null)) {
      badNames.push(stem);
      continue;
    }
    const group = byAnimation.get(name.animation) ?? { ...name, frames: [] };
    group.frames.push({ stem, index: name.index });
    byAnimation.set(name.animation, group);
  }
  const groups = [...byAnimation.values()]
    .sort((a, b) => (a.animation < b.animation ? -1 : 1))
    .map(({ animation, base, direction, frames }) => {
      frames.sort((a, b) => a.index - b.index);
      return {
        animation,
        base,
        direction,
        indexes: frames.map((f) => f.index),
        stems: frames.map((f) => f.stem),
      };
    });
  return { groups, badNames };
}
