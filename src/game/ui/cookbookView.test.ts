import { describe, expect, it } from 'vitest';
import {
  cookBlocked,
  coversInView,
  lastShelfStart,
  RECIPES_PER_SPREAD,
  spreadCount,
} from './cookbookView';

describe('spreadCount', () => {
  it('fits four recipes on a spread, and shows at least one', () => {
    expect(RECIPES_PER_SPREAD).toBe(4);
    expect(spreadCount(11)).toBe(3);
    expect(spreadCount(8)).toBe(2);
    expect(spreadCount(0)).toBe(1);
  });
});

describe('cookBlocked', () => {
  it('names why a recipe cannot be cooked from the book, or null if it can', () => {
    expect(cookBlocked('ok', 'stove')).toBeNull();
    expect(cookBlocked('noFreeStation', 'oven')).toBe('No free oven');
    expect(cookBlocked('notEnoughCoins', 'stove')).toBe('Not enough coins');
    expect(cookBlocked('wrongEquipment', 'oven')).toBe('Cooked in the oven');
    expect(cookBlocked('busy', 'stove')).toBe('Already cooking');
  });
});

describe('sliding the shelf', () => {
  it('counts the whole covers in view (the last needs no gap after it)', () => {
    expect(coversInView(900, 316, 16)).toBe(2); // 300 px covers: 616 fits, 932 does not
    expect(coversInView(932, 316, 16)).toBe(3);
    expect(coversInView(100, 316, 16)).toBe(1);
    expect(coversInView(500, 0, 16)).toBe(1); // not laid out yet
  });

  it('slides no further than the last book in view', () => {
    expect(lastShelfStart(6, 2)).toBe(4);
    expect(lastShelfStart(6, 6)).toBe(0);
    expect(lastShelfStart(6, 8)).toBe(0);
  });
});
