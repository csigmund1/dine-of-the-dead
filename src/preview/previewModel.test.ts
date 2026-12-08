import { describe, expect, it } from 'vitest';
import type { SpriteAnimation, SpriteEntry } from '../game/spriteIndex';
import { FIDGET_PAUSE_S, frameAt, previewRows } from './previewModel';

/** An animation of `base` facing `direction`; loops unless `loop` says otherwise. */
const anim = (
  base: string,
  direction: string | null,
  frames: string[],
  fps = 8,
  loop = true,
): SpriteAnimation => ({
  key: direction ? `${base}-${direction}` : base,
  base,
  direction,
  frames,
  fps,
  loop,
});

const entry = (animations: SpriteEntry['animations']): SpriteEntry => ({
  image: 'x.png',
  atlas: 'x.json',
  frame: { w: 48, h: 48 },
  anchor: { x: 24, y: 46 },
  animations,
});

describe('previewRows', () => {
  it('shows each animation as SE, SW (mirrored SE), NE, NW (mirrored NE)', () => {
    const rows = previewRows(
      entry([
        anim('walk', 'ne', ['walk-ne-0']),
        anim('walk', 'se', ['walk-se-0']),
        anim('idle', 'se', ['idle-se-0']),
      ]),
    );
    expect(rows.map((r) => [r.base, r.frameCount])).toEqual([
      ['idle', 1],
      ['walk', 1],
    ]);
    expect(rows[1]!.views).toEqual([
      { label: 'SE', frames: ['walk-se-0'], fps: 8, flip: false },
      { label: 'SW (mirror)', frames: ['walk-se-0'], fps: 8, flip: true },
      { label: 'NE', frames: ['walk-ne-0'], fps: 8, flip: false },
      { label: 'NW (mirror)', frames: ['walk-ne-0'], fps: 8, flip: true },
    ]);
  });

  it('shows a drawn SW instead of mirroring SE', () => {
    const rows = previewRows(
      entry([anim('stove', 'sw', ['stove-sw-0']), anim('stove', 'se', ['stove-se-0'])]),
    );
    expect(rows[0]!.views).toEqual([
      { label: 'SE', frames: ['stove-se-0'], fps: 8, flip: false },
      { label: 'SW', frames: ['stove-sw-0'], fps: 8, flip: false },
    ]);
  });

  it('shows a sprite without facings once', () => {
    const rows = previewRows(entry([anim('idle', null, ['idle-0'])]));
    expect(rows).toEqual([
      {
        base: 'idle',
        frameCount: 1,
        views: [{ label: 'idle', frames: ['idle-0'], fps: 8, flip: false }],
      },
    ]);
  });
  it('plays a fidget from the standing pose after a still pause, at its own speed', () => {
    const rows = previewRows(
      entry([anim('fidget', 'se', ['f0', 'f1'], 4, false), anim('idle', 'se', ['still'])]),
    );
    const fidget = rows.find((r) => r.base === 'fidget')!.views[0]!;
    expect(fidget.fps).toBe(4);
    expect(fidget.frames).toEqual([...Array(FIDGET_PAUSE_S * 4).fill('still'), 'f0', 'f1']);
  });
});

describe('frameAt', () => {
  it('steps through the loop at the given speed and wraps around', () => {
    expect(frameAt(0, 8, 4)).toBe(0);
    expect(frameAt(124, 8, 4)).toBe(0);
    expect(frameAt(125, 8, 4)).toBe(1);
    expect(frameAt(500, 8, 4)).toBe(0);
    expect(frameAt(625, 8, 4)).toBe(1);
  });

  it('is 0 for an empty animation', () => {
    expect(frameAt(1000, 8, 0)).toBe(0);
  });
});
