import { describe, expect, it } from 'vitest';
import { SHOP_KINDS } from '../../../sim/catalog';
import { sellPrice } from '../../../sim/sell';
import { createInitialState } from '../../../sim/state';
import { stoveOf } from '../../../sim/testUtils';
import { textWidth } from '../shelf/font';
import { askText, forSaleOf, sellName, sellText, TAG_SIZE, type ForSale } from './sellWords';

const table: ForSale = {
  id: 4,
  name: 'Midnight table',
  price: 30,
  obstacle: null,
};

describe('the Sell tag', () => {
  it('says what it gives, and why it cannot', () => {
    expect(sellText(table)).toBe('Sell ¢30');
    expect(sellName(table)).toBe('Sell Midnight table for 30 coins');
    expect(sellName({ ...table, obstacle: 'Someone is using it.' })).toBe(
      'Sell Midnight table for 30 coins. Someone is using it.',
    );
  });

  it('says of an item what it is called, what it gives and what keeps it', () => {
    const state = createInitialState();
    const stove = stoveOf(state);
    const sale = { id: stove.id, name: 'Grimy stove', price: 75 };
    const only = 'Your only stove has to stay. Buy another first.';
    expect(forSaleOf(state, stove)).toEqual({ ...sale, obstacle: only });
    state.items.push({ ...stove, id: 99, tile: { col: 5, row: 5 } });
    expect(forSaleOf(state, stove)).toEqual({ ...sale, obstacle: null });
  });

  it('has room for the question about the dearest item', () => {
    const price = Math.max(...SHOP_KINDS.map(sellPrice));
    expect(textWidth(askText({ ...table, price }), true) + 2).toBeLessThanOrEqual(TAG_SIZE.w);
  });
});
