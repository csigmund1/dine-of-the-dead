import { describe, expect, it } from 'vitest';
import { SHOP } from '../../../sim/catalog';
import { sellPrice } from '../../../sim/sell';
import { textWidth } from '../shelf/font';
import { askText, sellName, sellText, TAG_SIZE, type ForSale } from './sellWords';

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

  it('has room for the question about the dearest item', () => {
    const price = Math.max(...Object.keys(SHOP).map((kind) => sellPrice(kind as 'stove')));
    expect(textWidth(askText({ ...table, price }), true) + 2).toBeLessThanOrEqual(TAG_SIZE.w);
  });
});
