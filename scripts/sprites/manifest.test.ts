import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { groupFrames, parseFrameName, parseManifest } from './manifest.ts';

describe('parseFrameName', () => {
  it('splits animation, direction and index', () => {
    expect(parseFrameName('walk-carry-ne-3', ['se', 'ne'])).toEqual({
      animation: 'walk-carry-ne',
      base: 'walk-carry',
      direction: 'ne',
      index: 3,
    });
  });

  it('has no direction when the sprite has none', () => {
    expect(parseFrameName('idle-0')).toEqual({
      animation: 'idle',
      base: 'idle',
      direction: null,
      index: 0,
    });
  });

  it('is null without a frame index', () => {
    expect(parseFrameName('idle-se', ['se'])).toBeNull();
  });
});

describe('parseManifest', () => {
  it('reads the sprites table', () => {
    const spec = { kind: 'object', frame: { w: 32, h: 32 }, anchor: { x: 16, y: 24 } };
    expect(parseManifest(JSON.stringify({ sprites: { stove: spec } }))).toEqual({ stove: spec });
  });

  it('rejects a file without one', () => {
    expect(() => parseManifest('{}')).toThrow('sprites');
  });

  it('reads the game manifest', () => {
    expect(() =>
      parseManifest(readFileSync(join(import.meta.dirname, '../../art/sprites.json'), 'utf8')),
    ).not.toThrow();
  });
});

describe('groupFrames', () => {
  it('groups frames into animations sorted by name, frames in index order', () => {
    const { groups, badNames } = groupFrames(
      ['walk-se-1', 'idle-se-0', 'walk-se-0', 'walk-se-10'],
      ['se'],
    );
    expect(badNames).toEqual([]);
    expect(groups).toEqual([
      { animation: 'idle-se', base: 'idle', direction: 'se', indexes: [0], stems: ['idle-se-0'] },
      {
        animation: 'walk-se',
        base: 'walk',
        direction: 'se',
        indexes: [0, 1, 10],
        stems: ['walk-se-0', 'walk-se-1', 'walk-se-10'],
      },
    ]);
  });

  it('sets aside names without an index, or without a direction when the sprite has them', () => {
    expect(groupFrames(['idle', 'idle-0', 'idle-se-0'], ['se']).badNames).toEqual([
      'idle',
      'idle-0',
    ]);
    expect(groupFrames(['idle-0']).badNames).toEqual([]);
  });
});
