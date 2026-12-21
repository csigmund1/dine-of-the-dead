import { describe, expect, it } from 'vitest';
import type { SpriteAnimation, SpriteEntry } from '../game/spriteIndex';
import {
  characterSearch,
  characterSprites,
  FIDGET_PAUSE_S,
  frameAt,
  pageFromSearch,
  previewRows,
  standingFrame,
  vipNote,
} from './previewModel';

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
  kind: 'character',
  animations,
});

describe('previewRows', () => {
  it('shows each animation in its drawn facings, SE then NE, without the mirrors', () => {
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
      { label: 'SE', frames: ['walk-se-0'], fps: 8 },
      { label: 'NE', frames: ['walk-ne-0'], fps: 8 },
    ]);
  });

  it('shows a drawn SW', () => {
    const rows = previewRows(
      entry([anim('stove', 'sw', ['stove-sw-0']), anim('stove', 'se', ['stove-se-0'])]),
    );
    expect(rows[0]!.views).toEqual([
      { label: 'SE', frames: ['stove-se-0'], fps: 8 },
      { label: 'SW', frames: ['stove-sw-0'], fps: 8 },
    ]);
  });

  it('shows a sprite without facings once', () => {
    const rows = previewRows(entry([anim('idle', null, ['idle-0'])]));
    expect(rows).toEqual([
      {
        base: 'idle',
        frameCount: 1,
        views: [{ label: 'idle', frames: ['idle-0'], fps: 8 }],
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

describe('characterSprites', () => {
  it('keeps characters, drafts included, and leaves static objects to the objects page', () => {
    const index = {
      sprites: {
        worker: entry([]),
        furniture: { ...entry([]), kind: 'object' as const },
        'worker-drafts': { ...entry([]), draft: true },
      },
    };
    expect(characterSprites(index).map(([name]) => name)).toEqual(['worker', 'worker-drafts']);
  });
});

describe('standingFrame', () => {
  it('is the first idle frame facing SE', () => {
    const e = entry([
      anim('walk', 'se', ['w0']),
      anim('idle', 'ne', ['i-ne']),
      anim('idle', 'se', ['i-se']),
    ]);
    expect(standingFrame(e)).toBe('i-se');
  });

  it('falls back to any idle, then to the first animation', () => {
    expect(standingFrame(entry([anim('walk', 'se', ['w0']), anim('idle', 'ne', ['i-ne'])]))).toBe(
      'i-ne',
    );
    expect(standingFrame(entry([anim('walk', 'se', ['w0'])]))).toBe('w0');
    expect(standingFrame(entry([]))).toBeUndefined();
  });
});

describe('pageFromSearch / characterSearch', () => {
  it('is the gallery without a sprite', () => {
    expect(pageFromSearch('')).toEqual({ page: 'gallery' });
    expect(pageFromSearch('?anim=walk')).toEqual({ page: 'gallery' });
  });

  it('round-trips a character page and its animation', () => {
    expect(pageFromSearch(characterSearch('zombie-cop', 'walk-carry'))).toEqual({
      page: 'character',
      sprite: 'zombie-cop',
      animation: 'walk-carry',
    });
    expect(pageFromSearch(characterSearch('zombie'))).toEqual({
      page: 'character',
      sprite: 'zombie',
      animation: null,
    });
  });
});

describe('vipNote', () => {
  it('names a VIP look and says it is in the game, for every built VIP', () => {
    expect(vipNote('zombie-wandering-chef')).toBe('VIP: Wandering Chef, in the game');
    expect(vipNote('zombie-sous-chef')).toBe('VIP: Sous-Chef, in the game');
    expect(vipNote('zombie-high-roller')).toBe('VIP: High Roller, in the game');
    expect(vipNote('zombie-glutton')).toBe('VIP: Glutton, in the game');
  });

  it('gives no note to an ordinary look', () => {
    expect(vipNote('zombie')).toBeUndefined();
    expect(vipNote('zombie-cop')).toBeUndefined();
  });
});
