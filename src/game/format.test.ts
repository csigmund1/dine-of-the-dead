import { describe, expect, it } from 'vitest';
import { formatDuration } from './format';

describe('formatDuration', () => {
  it.each([
    [0, '0s'],
    [3000, '3s'],
    [60_000, '1m'],
    [90_000, '1m 30s'],
    [10 * 60_000, '10m'],
    [60 * 60_000, '1h'],
    [75 * 60_000, '1h 15m'],
    [4 * 3_600_000, '4h'],
    [2 * 86_400_000, '2d'],
    [86_400_000 + 3_600_000 + 60_000, '1d 1h'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatDuration(ms)).toBe(text);
  });
});
