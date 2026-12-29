import { expect, test } from '@playwright/test';
import { DISH_SPRITE } from '../../src/game/dishArt';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import { seatedHeadTop } from '../../src/game/pose';
import type { Worker } from '../../src/sim/workers';
import {
  cameraZoom,
  customerLook,
  customers,
  items,
  makePlain,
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
  await makePlain(page); // before its head is measured
  const [arriving] = await customers(page);
  expect(await orderBubble(page, arriving!.id)).toBeNull();
  // Every frame from now until 30 frames after the bubble first shows, where its tail is drawn.
  const tails = page.evaluate(
    (id) =>
      new Promise<{ x: number; y: number }[]>((resolve) => {
        const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
        const seen: { x: number; y: number }[] = [];
        const look = () => {
          const bubble = scene.probe.orderBubble(id);
          if (bubble) seen.push(bubble.tail);
          if (seen.length < 30) requestAnimationFrame(look);
          else resolve(seen);
        };
        look();
      }),
    arriving!.id,
  );

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 20_000 })
    .toBe('waiting');
  const [zombie] = await customers(page);
  await expect.poll(async () => (await orderBubble(page, zombie!.id))?.dish).toEqual(BURGER);

  // The smallest dot rests on the top centre of the seated zombie's head (no patience bar), and the
  // dish is in the middle of the box (its frame 1 art px high: dishes sit low in their frames).
  const bubble = (await orderBubble(page, zombie!.id))!;
  // It shows up where it stays: no gliding in with the zombie as it settles on its chair.
  expect(new Set((await tails).map((t) => `${t.x},${t.y}`)).size).toBe(1);
  const look = (await customerLook(page))!;
  const zoom = await cameraZoom(page);
  // The frame's bottom is 2 px below the feet (52 px frames anchored at y 50).
  const foot = { x: look.bottom.x, y: look.bottom.y - 2 * zoom };
  const head = seatedHeadTop(zombie!.look, zombie!.facing);
  // Within an art pixel: the bubble is drawn at whole art pixels, some heads centre on a half.
  expect(Math.abs(bubble.tail.x - (foot.x + head.x * zoom))).toBeLessThanOrEqual(zoom);
  expect(Math.abs(bubble.tail.y - (foot.y + head.y * zoom))).toBeLessThanOrEqual(zoom);
  expect(Math.abs(bubble.dishMiddle.x - bubble.boxMiddle.x)).toBeLessThanOrEqual(zoom);
  expect(bubble.boxMiddle.y - bubble.dishMiddle.y).toBeCloseTo(zoom, 0);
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
