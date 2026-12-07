import type Phaser from 'phaser';
import {
  gameSprites,
  phaserAnimKey,
  playsOnce,
  SPRITES_URL,
  type SpriteIndex,
} from './spriteIndex';

/** Cache key of the packed sprite index (public/assets/sprites/index.json). */
const INDEX_KEY = 'sprite-index';

/**
 * Call from a scene's preload: loads the sprite index, then every sheet it lists as an atlas named
 * after the sprite. Each frame's `anchor` becomes its origin (Phaser reads it as the frame pivot).
 */
export function loadSprites(scene: Phaser.Scene): void {
  scene.load.json(INDEX_KEY, `${SPRITES_URL}/index.json`);
  scene.load.once(
    `filecomplete-json-${INDEX_KEY}`,
    (_key: string, _type: string, index: SpriteIndex) => {
      for (const [name, entry] of gameSprites(index)) {
        scene.load.atlas(name, `${SPRITES_URL}/${entry.image}`, `${SPRITES_URL}/${entry.atlas}`);
      }
    },
  );
}

/**
 * Call from create, after loadSprites: makes a Phaser animation for every animation in the index
 * (frames in play order, each at its own fps) and returns the index.
 */
export function createSpriteAnimations(scene: Phaser.Scene): SpriteIndex {
  const index = scene.cache.json.get(INDEX_KEY) as SpriteIndex;
  for (const [name, entry] of gameSprites(index)) {
    for (const anim of entry.animations) {
      const key = phaserAnimKey(name, anim);
      if (scene.anims.exists(key)) continue; // animations are global: made once per game
      scene.anims.create({
        key,
        frames: anim.frames.map((frame) => ({ key: name, frame })),
        frameRate: anim.fps,
        repeat: playsOnce(anim) ? 0 : -1,
      });
    }
  }
  return index;
}
