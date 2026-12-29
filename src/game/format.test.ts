import { describe, expect, it } from 'vitest';
import { formatClock, formatCoins, formatDuration, formatPlayTime, shortCoins } from './format';

describe('formatPlayTime', () => {
  it.each([
    [0, '0s'],
    [42_000, '42s'],
    [90_000, '1m'],
    [3_599_000, '59m'],
    [4_500_000, '1h 15m'],
    [100_860_000, '1d 4h'],
  ])('%i ms is %s', (ms, text) => expect(formatPlayTime(ms)).toBe(text));
});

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

describe('formatClock', () => {
  it.each([
    [600_000, '10:00'],
    [543_000, '9:03'],
    [59_001, '1:00'],
    [100, '0:01'],
    [0, '0:00'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatClock(ms)).toBe(text);
  });
});

describe('coin totals', () => {
  it.each([
    [0, '0'],
    [48, '48'],
    [8011, '8,011'],
    [999_999, '999,999'],
    [1_000_000, '1.00M'],
    [1_275_000, '1.27M'], // rounded down: never more than there is
    [12_990_000, '12.9M'],
    [999_999_999, '999M'],
    [2_500_000_000, '2.50B'],
  ])('%i on the shelf → %s', (coins, text) => {
    expect(shortCoins(coins)).toBe(text);
  });

  it('can be written out in full', () => {
    expect(formatCoins(1_275_000)).toBe('1,275,000');
  });
});
