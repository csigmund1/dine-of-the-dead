import { expect, test } from '@playwright/test';
import {
  customerLook,
  customers,
  customerSprites,
  items,
  orderBubble,
  shotAround,
  startGame,
  stockCounter,
} from './helpers';

test('a forced High Roller comes in by the real rules, in its own look, and orders', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4&vip=high-roller');
  await page.evaluate(() => {
    window.__session!.state.workers = []; // nobody serves: it stays seated, waiting
  });
  await stockCounter(page, 4);

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 20_000 })
    .toBe('waiting');
  await expect
    .poll(async () => (await customerLook(page))?.anim)
    .toMatch(/^zombie-high-roller:sit-/);
  for (const { kind, sprite } of await customerSprites(page)) {
    expect({ kind, sprite }).toEqual({ kind: 'high-roller', sprite: 'zombie-high-roller' });
  }
  const [vip] = await customers(page);
  await expect.poll(async () => Boolean(await orderBubble(page, vip!.id))).toBe(true);
  const chair = (await items(page)).find((i) => i.id === vip!.chairId)!;
  await shotAround(page, chair.tile, 'test-results/vip-high-roller-seated.png', 380);
  await page.screenshot({ path: 'test-results/vip-high-roller-game.png' });
  expect(errors).toEqual([]);
});
