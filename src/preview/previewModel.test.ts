import { describe, expect, it } from 'vitest';
import type { SpriteEntry } from '../game/spriteIndex';
import { FIDGET_PAUSE_S, frameAt, previewRows } from './previewModel';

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
        { key: 'walk-ne', base: 'walk', direction: 'ne', frames: ['walk-ne-0'], fps: 8 },
        { key: 'walk-se', base: 'walk', direction: 'se', frames: ['walk-se-0'], fps: 8 },
        { key: 'idle-se', base: 'idle', direction: 'se', frames: ['idle-se-0'], fps: 8 },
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

  it('shows a sprite without facings once', () => {
    const rows = previewRows(
      entry([{ key: 'idle', base: 'idle', direction: null, frames: ['idle-0'], fps: 8 }]),
    );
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
      entry([
        { key: 'fidget-se', base: 'fidget', direction: 'se', frames: ['f0', 'f1'], fps: 4 },
        { key: 'idle-se', base: 'idle', direction: 'se', frames: ['still'], fps: 8 },
      ]),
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
