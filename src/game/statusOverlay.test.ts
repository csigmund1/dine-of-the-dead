import { describe, expect, it } from 'vitest';
import { orderBubbleTip } from './statusOverlay';

describe('orderBubbleTip', () => {
  it('rests the tail on the top centre of the seated head', () => {
    expect(orderBubbleTip({ x: 100, y: 200 }, { x: -1.5, y: -44 })).toEqual({ x: 98.5, y: 156 });
  });
});
