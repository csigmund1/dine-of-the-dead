import { expect, test } from '@playwright/test';
import { DIRTY_PLATE, DISH_SPRITE } from '../../src/game/dishArt';
import { neighbor, sameTile } from '../../src/sim/grid';
import {
  customers,
  itemOfKind,
  items,
  propLook,
  shotAround,
  startGame,
  stockCounter,
} from './helpers';

const BURGER = { texture: DISH_SPRITE, frame: 'brainBurger-0' };

test('Brain Burger shows on its plate on the counter and in front of the eating zombie, then the dirty plate is left', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4');
  await stockCounter(page, 1);
  const counter = await itemOfKind(page, 'counter');
  await expect.poll(() => propLook(page, counter.id)).toEqual(BURGER);
  await shotAround(page, counter.tile, 'test-results/dish-art-counter.png');

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 20_000 })
    .toBe('eating');
  const [zombie] = await customers(page);
  const chair = (await items(page)).find((i) => i.id === zombie!.chairId)!;
  const faced = neighbor(chair.tile, chair.facing);
  const table = (await items(page)).find((i) => sameTile(i.tile, faced))!;
  expect(await propLook(page, table.id)).toEqual(BURGER);
  await shotAround(page, table.tile, 'test-results/dish-art-table.png');
  await page.screenshot({ path: 'test-results/dish-art-game.png' });

  // The zombie finishes, the food is gone, and its dirty plate stays until a worker clears it.
  await expect
    .poll(() => propLook(page, table.id), { timeout: 30_000, intervals: [50] })
    .toEqual(DIRTY_PLATE);
  await shotAround(page, table.tile, 'test-results/dish-art-dirty-plate.png');
  expect(errors).toEqual([]);
});
