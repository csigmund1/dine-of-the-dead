import { expect, test } from '@playwright/test';
import { DISH_SPRITE } from '../../src/game/dishArt';
import type { Worker } from '../../src/sim/workers';
import {
  customerLook,
  customers,
  items,
  orderBubble,
  shotAround,
  startGame,
  stockCounter,
} from './helpers';

const BURGER = { texture: DISH_SPRITE, frame: 'brainBurger-0' };

test('a seated zombie thinks of the dish it ordered until a worker brings it', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=4');
  // Keep the workers out of the way so the zombie sits waiting.
  await page.evaluate(() => {
    const state = window.__session!.state;
    (window as unknown as { heldWorkers: Worker[] }).heldWorkers = state.workers;
    state.workers = [];
  });
  await stockCounter(page, 1);

  // Walking in, it thinks of nothing yet.
  await expect.poll(async () => (await customers(page))[0]?.stage).toBe('arriving');
  const [arriving] = await customers(page);
  expect(await orderBubble(page, arriving!.id)).toBeNull();

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 20_000 })
    .toBe('waiting');
  const [zombie] = await customers(page);
  await expect.poll(async () => (await orderBubble(page, zombie!.id))?.dish).toEqual(BURGER);

  // The bubble is over the zombie's head, clear of its patience bar (bar top ≈ 7 + 1 px above).
  const bubble = (await orderBubble(page, zombie!.id))!;
  const look = (await customerLook(page))!;
  expect(bubble.bottom.y).toBeLessThan(look.top.y - 8);
  const chair = (await items(page)).find((i) => i.id === zombie!.chairId)!;
  await shotAround(page, chair.tile, 'test-results/v2-order-bubble.png', 380);

  // The workers come back and bring the burger: the bubble goes as it starts eating.
  await page.evaluate(() => {
    window.__session!.state.workers = (window as unknown as { heldWorkers: Worker[] }).heldWorkers;
  });
  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 20_000, intervals: [50] })
    .toBe('eating');
  await expect.poll(() => orderBubble(page, zombie!.id)).toBeNull();
  await shotAround(page, chair.tile, 'test-results/v2-order-bubble-served.png', 380);
  expect(errors).toEqual([]);
});
