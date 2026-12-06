import { describe, expect, it } from 'vitest';
import { GAME_TITLE } from './constants';

describe('constants', () => {
  it('has the game title', () => {
    expect(GAME_TITLE).toBe('Dine of the Dead');
  });
});
