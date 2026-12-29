import { expect, it } from 'vitest';
import { noticeOf } from './notices';

it('says what a chef hat brings, by the dish', () => {
  const second = (recipeId: 'wormHotdog' | 'toenailChips') =>
    noticeOf({ kind: 'hat', recipeId, hats: 2 });
  expect(second('wormHotdog')).toBe('2nd chef hat for Worm Hotdog: its fans come more often');
  expect(second('toenailChips')).toBe('2nd chef hat for Toenail Chips: it sells for more');
});

it('leaves payments to the coins over the zombie', () => {
  expect(noticeOf({ kind: 'paid', customerId: 1, amount: 3 })).toBeNull();
});
