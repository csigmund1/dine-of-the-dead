import { describe, expect, it } from 'vitest';
import { getPixel } from './image.ts';
import { indexEntry, packSprite } from './pack.ts';
import { CHARACTER, figure, frameSet, PALETTE } from './testFrames.ts';

describe('packSprite', () => {
  const frames = frameSet({ idle: 2, walk: 4 });
  frames.set('walk-ne-3', figure(15, 26, 30, PALETTE[2]));
  const { sheet, atlas } = packSprite('worker.png', CHARACTER, frames);

  it('puts each animation on its own row, sorted by name, frames in index order', () => {
    expect([sheet.width, sheet.height]).toEqual([4 * 32, 4 * 32]);
    expect(atlas.frames['idle-ne-0']!.frame).toEqual({ x: 0, y: 0, w: 32, h: 32 });
    expect(atlas.frames['idle-se-1']!.frame).toEqual({ x: 32, y: 32, w: 32, h: 32 });
    expect(atlas.frames['walk-ne-3']!.frame).toEqual({ x: 96, y: 64, w: 32, h: 32 });
    expect(atlas.frames['walk-se-0']!.frame).toEqual({ x: 0, y: 96, w: 32, h: 32 });
    expect(Object.keys(atlas.frames)).toHaveLength(12);
  });

  it('copies each frame into its cell', () => {
    expect(getPixel(sheet, 96 + 16, 64 + 20)).toEqual({ ...PALETTE[2], a: 255 });
    expect(getPixel(sheet, 64 + 16, 64 + 20)).toEqual({ ...PALETTE[1], a: 255 });
    expect(getPixel(sheet, 64 + 16, 0 + 20).a).toBe(0);
  });

  it('gives every frame the anchor as a fraction, for Phaser to use as its origin', () => {
    expect(atlas.frames['walk-se-2']!.anchor).toEqual({ x: 0.5, y: 30 / 32 });
  });

  it('names the sheet image and its size', () => {
    expect(atlas.meta).toEqual({ image: 'worker.png', size: { w: 128, h: 128 }, scale: '1' });
  });
});

describe('indexEntry', () => {
  it('lists the files, geometry and each animation with its frames in play order', () => {
    const entry = indexEntry('worker', CHARACTER, ['walk-se-1', 'idle-ne-0', 'walk-se-0']);
    expect(entry).toEqual({
      image: 'worker.png',
      atlas: 'worker.json',
      frame: { w: 32, h: 32 },
      anchor: { x: 16, y: 30 },
      kind: 'character',
      animations: [
        {
          key: 'idle-ne',
          base: 'idle',
          direction: 'ne',
          frames: ['idle-ne-0'],
          fps: 8,
          loop: true,
        },
        {
          key: 'walk-se',
          base: 'walk',
          direction: 'se',
          frames: ['walk-se-0', 'walk-se-1'],
          fps: 8,
          loop: true,
        },
      ],
    });
  });
});

describe('indexEntry speeds', () => {
  it("uses an animation's own fps from the manifest, the default otherwise", () => {
    const entry = indexEntry('worker', { ...CHARACTER, fps: { fidget: 5 } }, [
      'fidget-se-0',
      'walk-se-0',
    ]);
    expect(entry.animations.map((a) => [a.key, a.fps])).toEqual([
      ['fidget-se', 5],
      ['walk-se', 8],
    ]);
  });

  it('marks the animations listed in playOnce as not looping', () => {
    const entry = indexEntry('worker', { ...CHARACTER, playOnce: ['fidget'] }, [
      'fidget-se-0',
      'walk-se-0',
    ]);
    expect(entry.animations.map((a) => [a.key, a.loop])).toEqual([
      ['fidget-se', false],
      ['walk-se', true],
    ]);
  });

  it('marks a draft sprite, so the game skips it', () => {
    expect(indexEntry('worker', CHARACTER, ['idle-se-0']).draft).toBeUndefined();
    expect(indexEntry('drafts', { ...CHARACTER, draft: true }, ['idle-se-0']).draft).toBe(true);
  });
});
