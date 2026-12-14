/**
 * The list of packed sprites that `npm run sprites:pack` writes to
 * public/assets/sprites/index.json: what each sheet holds, so the game never parses frame names.
 */

/** Where the packed sheets, atlases and the index are served from. */
export const SPRITES_URL = 'assets/sprites';

export interface SpriteAnimation {
  /** Animation plus direction, e.g. "walk-se". */
  key: string;
  /** Animation without the direction, e.g. "walk". */
  base: string;
  /** A drawn direction ("se", "ne"), or null for a sprite without facings. */
  direction: string | null;
  /** Atlas frame names, in play order. */
  frames: string[];
  /** Playback speed in frames per second. */
  fps: number;
  /** False for an animation that plays once and stops (`playOnce` in art/sprites.json). */
  loop: boolean;
}

/** A character (shown on /sprites.html) or a static object (furniture, dishes; /objects.html). */
export type SpriteKind = 'character' | 'object';

export interface SpriteEntry {
  /** Sheet image and Phaser JSON-hash atlas, relative to SPRITES_URL. */
  image: string;
  atlas: string;
  frame: { w: number; h: number };
  /** Feet point in pixel-edge coordinates (see docs/art-style.md). */
  anchor: { x: number; y: number };
  kind: SpriteKind;
  /** Candidates for review: shown on /sprites.html, never loaded by the game. */
  draft?: boolean;
  animations: SpriteAnimation[];
}

export interface SpriteIndex {
  sprites: Record<string, SpriteEntry>;
}

/** The sprites the game uses: every packed sprite except drafts. */
export function gameSprites(index: SpriteIndex): Array<[name: string, entry: SpriteEntry]> {
  return Object.entries(index.sprites).filter(([, entry]) => !entry.draft);
}

/** How long (ms) one run through an animation lasts. */
export const animationMs = (anim: SpriteAnimation): number =>
  (anim.frames.length * 1000) / anim.fps;

/** The Phaser animation key for one of a sprite's animations, e.g. "worker:walk-se". */
export const phaserAnimKey = (sprite: string, anim: SpriteAnimation): string =>
  `${sprite}:${anim.key}`;

/** A packed sprite's entry; throws if the index lacks it. */
export function spriteEntry(index: SpriteIndex, sprite: string): SpriteEntry {
  const entry = index.sprites[sprite];
  if (!entry) throw new Error(`No "${sprite}" sprite in the sprite index`);
  return entry;
}

/** A sprite's animation by name and drawn direction; throws if it has none. */
export function requireAnimation(
  sprite: string,
  entry: SpriteEntry,
  base: string,
  direction: string,
): SpriteAnimation {
  const anim = findAnimation(entry, base, direction);
  if (!anim) throw new Error(`The ${sprite} sprite has no ${base}-${direction} animation`);
  return anim;
}

/** The Phaser animation key of each pose in each drawn view; throws if one is missing. */
export function animationKeys<P extends string, V extends string>(
  sprite: string,
  entry: SpriteEntry,
  poses: readonly P[],
  views: readonly V[],
): Record<P, Record<V, string>> {
  const keys = {} as Record<P, Record<V, string>>;
  for (const pose of poses) {
    keys[pose] = {} as Record<V, string>;
    for (const view of views) {
      keys[pose][view] = phaserAnimKey(sprite, requireAnimation(sprite, entry, pose, view));
    }
  }
  return keys;
}

/** A sprite's animation by name and drawn direction. */
export function findAnimation(
  entry: SpriteEntry,
  base: string,
  direction: string | null,
): SpriteAnimation | undefined {
  return entry.animations.find((a) => a.base === base && a.direction === direction);
}
