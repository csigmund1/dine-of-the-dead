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
}

export interface SpriteEntry {
  /** Sheet image and Phaser JSON-hash atlas, relative to SPRITES_URL. */
  image: string;
  atlas: string;
  frame: { w: number; h: number };
  /** Feet point in pixel-edge coordinates (see docs/art-style.md). */
  anchor: { x: number; y: number };
  animations: SpriteAnimation[];
}

export interface SpriteIndex {
  /** Frames per second for every animation (docs/art-style.md: 8–10). */
  fps: number;
  sprites: Record<string, SpriteEntry>;
}
