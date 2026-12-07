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
}

export interface SpriteEntry {
  /** Sheet image and Phaser JSON-hash atlas, relative to SPRITES_URL. */
  image: string;
  atlas: string;
  frame: { w: number; h: number };
  /** Feet point in pixel-edge coordinates (see docs/art-style.md). */
  anchor: { x: number; y: number };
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

/** Animations that play once and stop (the game returns to idle); all others loop. */
const PLAY_ONCE = new Set(['fidget']);

export const playsOnce = (anim: SpriteAnimation): boolean => PLAY_ONCE.has(anim.base);

/** How long (ms) one run through an animation lasts. */
export const animationMs = (anim: SpriteAnimation): number =>
  (anim.frames.length * 1000) / anim.fps;

/** The Phaser animation key for one of a sprite's animations, e.g. "worker:walk-se". */
export const phaserAnimKey = (sprite: string, anim: SpriteAnimation): string =>
  `${sprite}:${anim.key}`;

/** A sprite's animation by name and drawn direction. */
export function findAnimation(
  entry: SpriteEntry,
  base: string,
  direction: string | null,
): SpriteAnimation | undefined {
  return entry.animations.find((a) => a.base === base && a.direction === direction);
}
