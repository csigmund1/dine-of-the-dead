import { describe, expect, it } from 'vitest';
import type { SpriteEntry } from '../game/spriteIndex';
import { frameAt, previewRows } from './previewModel';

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
        { key: 'walk-ne', base: 'walk', direction: 'ne', frames: ['walk-ne-0'] },
        { key: 'walk-se', base: 'walk', direction: 'se', frames: ['walk-se-0'] },
        { key: 'idle-se', base: 'idle', direction: 'se', frames: ['idle-se-0'] },
      ]),
    );
    expect(rows.map((r) => r.base)).toEqual(['walk', 'idle']);
    expect(rows[0]!.views).toEqual([
      { label: 'SE', frames: ['walk-se-0'], flip: false },
      { label: 'SW (mirror)', frames: ['walk-se-0'], flip: true },
      { label: 'NE', frames: ['walk-ne-0'], flip: false },
      { label: 'NW (mirror)', frames: ['walk-ne-0'], flip: true },
    ]);
  });

  it('shows a sprite without facings once', () => {
    const rows = previewRows(
      entry([{ key: 'idle', base: 'idle', direction: null, frames: ['idle-0'] }]),
    );
    expect(rows).toEqual([
      { base: 'idle', views: [{ label: 'idle', frames: ['idle-0'], flip: false }] },
    ]);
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
