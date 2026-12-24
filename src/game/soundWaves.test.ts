import { describe, expect, it } from 'vitest';
import { soundWavePixels } from './pixels';
import { TEX } from './placeholderArt';
import { SPEAKER, waveAt, wavesFrom } from './soundWaves';

describe('waveAt', () => {
  it('pulses outward, rests, and starts again', () => {
    const beats = Array.from({ length: 6 }, (_, i) => waveAt(i * 180 + 1));
    expect(beats).toEqual([...TEX.soundWaves, null, null, TEX.soundWaves[0]]);
  });
});

describe('wavesFrom', () => {
  it('leaves the speaker the way the DJ faces', () => {
    expect(wavesFrom('colPlus')).toEqual({ at: SPEAKER.se, flipX: false, flipY: false });
    expect(wavesFrom('rowPlus').at.x).toBe(-SPEAKER.se.x);
    expect(wavesFrom('rowPlus')).toMatchObject({ flipX: true, flipY: false });
    expect(wavesFrom('rowMinus')).toEqual({ at: SPEAKER.ne, flipX: false, flipY: true });
    expect(wavesFrom('colMinus')).toMatchObject({ flipX: true, flipY: true });
  });
});

describe('soundWavePixels', () => {
  it('draws arcs down and to the right of the middle', () => {
    const grid = soundWavePixels([12]);
    const middle = grid.length / 2;
    const pixels = grid.flatMap((row, y) => row.flatMap((v, x) => (v ? [{ x, y }] : [])));
    const mean = (of: (p: { x: number; y: number }) => number) =>
      pixels.reduce((sum, p) => sum + of(p) + 0.5, 0) / pixels.length;
    expect(mean((p) => p.x)).toBeGreaterThan(middle + 5);
    expect(mean((p) => p.y)).toBeGreaterThan(middle + 2);
  });
});
