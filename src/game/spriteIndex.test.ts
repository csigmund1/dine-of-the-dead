import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { facingsOf, ITEM_KINDS } from '../sim/items';
import { PLACE_ANIMATION } from '../sim/workers';
import { FURNITURE_SPRITE, furnitureFrame } from './furnitureArt';
import {
  animationMs,
  findAnimation,
  gameSprites,
  phaserAnimKey,
  type SpriteAnimation,
  type SpriteEntry,
  type SpriteIndex,
} from './spriteIndex';

const anim = (base: string, direction: string | null, count: number, fps: number) =>
  ({
    key: direction ? `${base}-${direction}` : base,
    base,
    direction,
    frames: Array.from({ length: count }, (_, i) => `f${i}`),
    fps,
    loop: true,
  }) satisfies SpriteAnimation;

const entry: SpriteEntry = {
  image: 'w.png',
  atlas: 'w.json',
  frame: { w: 48, h: 48 },
  anchor: { x: 24, y: 46 },
  animations: [anim('walk', 'se', 8, 8), anim('walk', 'ne', 8, 8), anim('fidget', 'se', 3, 3)],
};

describe('sprite index helpers', () => {
  it('finds an animation by name and direction', () => {
    expect(findAnimation(entry, 'walk', 'ne')).toBe(entry.animations[1]);
    expect(findAnimation(entry, 'fidget', 'ne')).toBeUndefined();
  });

  it('times one run through an animation', () => {
    expect(animationMs(anim('fidget', 'se', 3, 3))).toBe(1000);
    expect(animationMs(anim('walk', 'se', 8, 8))).toBe(1000);
  });

  it('names Phaser animations per sprite', () => {
    expect(phaserAnimKey('worker', anim('walk', 'se', 8, 8))).toBe('worker:walk-se');
  });
});

describe('gameSprites', () => {
  it('leaves out drafts', () => {
    const index = { sprites: { worker: entry, 'worker-drafts': { ...entry, draft: true } } };
    expect(gameSprites(index).map(([name]) => name)).toEqual(['worker']);
  });
});

const packed = JSON.parse(readFileSync('public/assets/sprites/index.json', 'utf8')) as SpriteIndex;

describe('the packed furniture sprite', () => {
  it('has exactly one frame per item kind and facing, and no others', () => {
    const frames = packed.sprites[FURNITURE_SPRITE]?.animations.flatMap((a) => a.frames) ?? [];
    const expected = ITEM_KINDS.flatMap((kind) =>
      facingsOf(kind).map((facing) => furnitureFrame(kind, facing)),
    );
    expect([...frames].sort()).toEqual(expected.sort());
  });
});

describe('the packed worker sprite', () => {
  const index = packed;

  it.each(['se', 'ne'])('has the place-%s the sim times the handling by', (direction) => {
    const place = findAnimation(index.sprites.worker!, 'place', direction);
    expect(place?.frames).toHaveLength(PLACE_ANIMATION.frames);
    expect(place?.fps).toBe(PLACE_ANIMATION.fps);
  });
});
