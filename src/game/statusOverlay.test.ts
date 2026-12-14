import { describe, expect, it } from 'vitest';
import { customerTable } from '../sim/customers';
import { createInitialState } from '../sim/state';
import { itemOfKind, seatZombie, stockBrainBites } from '../sim/testUtils';
import { DIRTY_PLATE, DISH_SPRITE } from './dishArt';
import { cargoLook, propLooks } from './statusOverlay';

const DISHES = new Set(['brainBurger']);
const BURGER = { texture: DISH_SPRITE, frame: 'brainBurger-0' };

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

describe('cargoLook', () => {
  it('shows a carried serving as its dish, and carried plates as the dirty plate', () => {
    expect(cargoLook({ kind: 'serving', recipeId: 'brainBurger' }, DISHES)).toEqual(BURGER);
    expect(cargoLook({ kind: 'plates', count: 2 }, DISHES)).toEqual(DIRTY_PLATE);
  });
});
