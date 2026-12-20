import { describe, expect, it } from 'vitest';
import { customerTable } from '../sim/customers';
import { createInitialState } from '../sim/state';
import { itemOfKind, seatZombie, stockBrainBites } from '../sim/testUtils';
import { DIRTY_PLATE, DISH_SPRITE } from './dishArt';
import { cargoParts, orderBubbleTip, propLooks } from './statusOverlay';

const DISHES = new Set(['brainBurger']);
const BURGER = { texture: DISH_SPRITE, frame: 'brainBurger-0' };

describe('orderBubbleTip', () => {
  const foot = { x: 100, y: 200 };

  it('ends the tail straight above the zombie, clear of its head', () => {
    const tip = orderBubbleTip(foot, 2);
    expect(tip.x).toBe(foot.x);
    expect(tip.y).toBeLessThan(foot.y - 44); // HEAD_HEIGHT
  });

  it('stays just above the patience bar, which is fewer world px tall when zoomed in', () => {
    expect(orderBubbleTip(foot, 1).y).toBeLessThan(orderBubbleTip(foot, 3).y);
  });
});

describe('propLooks', () => {
  it('shows the dish on its counter and in front of the zombie eating it', () => {
    const state = createInitialState();
    stockBrainBites(state, 3);
    const zombie = seatZombie(state);
    zombie.stage = 'eating';
    const looks = propLooks(state, DISHES);
    expect(looks.get(itemOfKind(state, 'counter').id)).toEqual(BURGER);
    expect(looks.get(customerTable(state, zombie)!.id)).toEqual(BURGER);
  });

  it('shows the dirty plate on a table a zombie has eaten at', () => {
    const state = createInitialState();
    const table = itemOfKind(state, 'table');
    table.dirtyPlates = 1;
    expect(propLooks(state, DISHES).get(table.id)).toEqual(DIRTY_PLATE);
  });
});

describe('cargoParts', () => {
  it('shows nothing for empty hands and one picture for one serving', () => {
    expect(cargoParts(null, DISHES)).toEqual([]);
    expect(cargoParts({ kind: 'serving', recipeId: 'brainBurger', count: 1 }, DISHES)).toEqual([
      { look: BURGER, x: 0, y: 0 },
    ]);
  });

  it('shows two servings side by side', () => {
    const parts = cargoParts({ kind: 'serving', recipeId: 'brainBurger', count: 2 }, DISHES);
    expect(parts.map((p) => p.look)).toEqual([BURGER, BURGER]);
    expect(parts[0]!.x).toBe(-parts[1]!.x);
  });

  it('piles dirty plates up, but not without end', () => {
    const pile = (count: number) => cargoParts({ kind: 'plates', count }, DISHES);
    expect(pile(1)).toEqual([{ look: DIRTY_PLATE, x: 0, y: 0 }]);
    expect(pile(3).map((p) => p.y)).toEqual([0, -2, -4]);
    expect(pile(9)).toHaveLength(4);
  });
});
