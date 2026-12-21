import { describe, expect, it } from 'vitest';
import { customerTable } from '../sim/customers';
import { createInitialState } from '../sim/state';
import { itemOfKind, seatZombie, stockBrainBites } from '../sim/testUtils';
import { GLUTTON_PLATE_MS } from '../sim/vips';
import { CLEAN_PLATE, DIRTY_PLATE, DISH_SPRITE } from './dishArt';
import { cargoParts, itemParts, MAX_PILE, servingCounts } from './props';

const DISHES = new Set(['brainBurger']);
const BURGER = { texture: DISH_SPRITE, frame: 'brainBurger-0' };

/** A Glutton that has eaten `eaten` of its Brain Burgers, and the table it is at. */
function eatingGlutton(servings: number, eaten: number) {
  const state = createInitialState();
  const glutton = Object.assign(seatZombie(state), { kind: 'glutton', servings, stage: 'eating' });
  glutton.eatingMs = eaten * GLUTTON_PLATE_MS;
  return { state, tableId: customerTable(state, glutton)!.id };
}

describe('itemParts', () => {
  it('shows the dish on its counter and in front of the zombie eating it', () => {
    const state = createInitialState();
    stockBrainBites(state, 3);
    const zombie = seatZombie(state);
    zombie.stage = 'eating';
    const parts = itemParts(state, DISHES);
    const oneBurger = [{ look: BURGER, x: 0, y: 0 }];
    expect(parts.get(itemOfKind(state, 'counter').id)).toEqual(oneBurger);
    expect(parts.get(customerTable(state, zombie)!.id)).toEqual(oneBurger);
  });

  it('piles up the dirty plates on a table', () => {
    const state = createInitialState();
    const table = itemOfKind(state, 'table');
    const looks = () =>
      itemParts(state, DISHES)
        .get(table.id)
        ?.map((p) => p.look);
    table.dirtyPlates = 1;
    expect(looks()).toEqual([DIRTY_PLATE]);
    table.dirtyPlates = 3;
    expect(looks()).toEqual([DIRTY_PLATE, DIRTY_PLATE, DIRTY_PLATE]);
    table.dirtyPlates = 20;
    expect(looks()).toHaveLength(MAX_PILE.table);
  });

  it("a Glutton's pile goes down plate by plate, the dish always on top", () => {
    const looks = (eaten: number) => {
      const { state, tableId } = eatingGlutton(12, eaten);
      return itemParts(state, DISHES)
        .get(tableId)!
        .map((p) => p.look);
    };
    expect(looks(0)).toHaveLength(MAX_PILE.table);
    expect(looks(9)).toEqual([CLEAN_PLATE, CLEAN_PLATE, BURGER]);
    expect(looks(11)).toEqual([BURGER]);
  });
});

describe('servingCounts', () => {
  it("counts a counter's servings, but not one zombie's single meal", () => {
    const state = createInitialState();
    stockBrainBites(state, 3);
    seatZombie(state).stage = 'eating';
    expect([...servingCounts(state)]).toEqual([[itemOfKind(state, 'counter').id, 3]]);
  });

  it('counts down as a Glutton eats, to 1', () => {
    const count = (eaten: number) => {
      const { state, tableId } = eatingGlutton(7, eaten);
      return servingCounts(state).get(tableId);
    };
    expect([0, 0.9, 1, 6, 6.9].map(count)).toEqual([7, 7, 6, 1, 1]);
  });
});

describe('cargoParts', () => {
  const servings = (count: number, forTwo = false) =>
    cargoParts({ kind: 'serving', recipeId: 'brainBurger', count }, forTwo, DISHES);

  it('shows nothing for empty hands and one picture for one serving', () => {
    expect(cargoParts(null, false, DISHES)).toEqual([]);
    expect(servings(1)).toEqual([{ look: BURGER, x: 0, y: 0 }]);
  });

  it("shows two zombies' servings side by side", () => {
    const parts = servings(2, true);
    expect(parts.map((p) => p.look)).toEqual([BURGER, BURGER]);
    expect(parts[0]!.x).toBe(-parts[1]!.x);
  });

  it("shows a Glutton's order as a pile with the dish on top", () => {
    expect(servings(3)).toEqual([
      { look: CLEAN_PLATE, x: 0, y: 0 },
      { look: CLEAN_PLATE, x: 0, y: -2 },
      { look: BURGER, x: 0, y: -4 },
    ]);
    expect(servings(20)).toHaveLength(MAX_PILE.hands);
    expect(servings(20).at(-1)!.look).toEqual(BURGER);
  });

  it('piles dirty plates up, but not without end', () => {
    const pile = (count: number) => cargoParts({ kind: 'plates', count }, false, DISHES);
    expect(pile(1)).toEqual([{ look: DIRTY_PLATE, x: 0, y: 0 }]);
    expect(pile(3).map((p) => p.y)).toEqual([0, -2, -4]);
    expect(pile(9)).toHaveLength(MAX_PILE.hands);
  });
});
