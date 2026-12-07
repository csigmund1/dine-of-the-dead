import { describe, expect, it } from 'vitest';
import {
  animationMs,
  findAnimation,
  gameSprites,
  playsOnce,
  phaserAnimKey,
  type SpriteAnimation,
  type SpriteEntry,
} from './spriteIndex';

const anim = (base: string, direction: string | null, count: number, fps: number) =>
  ({
    key: direction ? `${base}-${direction}` : base,
    base,
    direction,
    frames: Array.from({ length: count }, (_, i) => `f${i}`),
    fps,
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

  it('plays the fidget once and loops the rest', () => {
    expect(playsOnce(anim('fidget', 'se', 3, 3))).toBe(true);
    expect(playsOnce(anim('walk', 'se', 8, 8))).toBe(false);
    expect(playsOnce(anim('idle', 'se', 1, 8))).toBe(false);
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
