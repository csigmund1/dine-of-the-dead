import { describe, expect, it } from 'vitest';
import { awayLines, formatDuration } from './format';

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

describe('awayLines', () => {
  const summary = { awayMs: 8 * 3_600_000, coins: 0, servings: 0, dishes: 0, xp: 0 };

  it('says what was sold, cooked and learned', () => {
    expect(
      awayLines({ ...summary, coins: 300, servings: 150, dishes: 1, xp: 166, soldOut: false }),
    ).toEqual([
      'You were away 8h.',
      'Zombies ate 150 servings and paid 300 coins.',
      '1 dish finished cooking.',
      '+166 XP',
    ]);
  });

  it('says only how long when nothing happened, and when the food ran out', () => {
    expect(awayLines({ ...summary, soldOut: false })).toEqual(['You were away 8h.']);
    expect(awayLines({ ...summary, awayMs: 8 * 3_600_000 + 1500, soldOut: false })[0]).toBe(
      'You were away 8h.',
    );
    expect(awayLines({ ...summary, servings: 1, coins: 2, xp: 1, soldOut: true })).toEqual([
      'You were away 8h.',
      'Zombies ate 1 serving and paid 2 coins.',
      '+1 XP',
      'The counters are empty: cook something to open again.',
    ]);
  });
});
