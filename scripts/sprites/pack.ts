/** Packs a sprite's frames into one sheet plus a Phaser atlas (JSON hash). */
import { blit, createImage, type Image } from './image.ts';
import type { SpriteEntry } from '../../src/game/spriteIndex.ts';
import { groupFrames, namedDirections, type SpriteSpec } from './manifest.ts';

/** Playback speed for every animation (docs/art-style.md: 8–10 fps). */
export const FPS = 8;

interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
  rotated: false;
  trimmed: false;
  spriteSourceSize: { x: 0; y: 0; w: number; h: number };
  sourceSize: { w: number; h: number };
  /** The anchor as a fraction of the frame: Phaser uses it as the sprite's origin. */
  anchor: { x: number; y: number };
}

export interface Atlas {
  frames: Record<string, AtlasFrame>;
  meta: { image: string; size: { w: number; h: number }; scale: '1' };
}

/**
 * One row per animation (animation and direction, sorted by name), frames left to right in
 * index order. Frame names in the atlas are the file names without .png.
 */
export function packSprite(
  imageFile: string,
  spec: SpriteSpec,
  frames: Map<string, Image>,
): { sheet: Image; atlas: Atlas } {
  const { groups, badNames } = groupFrames(frames.keys(), namedDirections(spec));
  if (badNames.length) throw new Error(`Bad frame names: ${badNames.join(', ')}`);
  const columns = Math.max(...groups.map((g) => g.stems.length));
  const { w, h } = spec.frame;
  const sheet = createImage(columns * w, groups.length * h);
  const atlas: Atlas = {
    frames: {},
    meta: { image: imageFile, size: { w: sheet.width, h: sheet.height }, scale: '1' },
  };
  groups.forEach(({ stems }, row) => {
    stems.forEach((stem, col) => {
      const img = frames.get(stem);
      if (img) blit(img, sheet, col * w, row * h);
      atlas.frames[stem] = {
        frame: { x: col * w, y: row * h, w, h },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w, h },
        sourceSize: { w, h },
        anchor: { x: spec.anchor.x / w, y: spec.anchor.y / h },
      };
    });
  });
  return { sheet, atlas };
}

/** The sprite's entry in public/assets/sprites/index.json: its files, geometry and animations. */
export function indexEntry(name: string, spec: SpriteSpec, stems: Iterable<string>): SpriteEntry {
  const { groups } = groupFrames(stems, namedDirections(spec));
  return {
    image: `${name}.png`,
    atlas: `${name}.json`,
    frame: spec.frame,
    anchor: spec.anchor,
    kind: spec.kind,
    ...(spec.draft ? { draft: true } : {}),
    animations: groups.map(({ animation, base, direction, stems: frames }) => ({
      key: animation,
      base,
      direction,
      frames,
      fps: spec.fps?.[base] ?? FPS,
      loop: !spec.playOnce?.includes(base),
    })),
  };
}
