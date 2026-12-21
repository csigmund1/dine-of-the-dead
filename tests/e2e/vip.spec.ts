import { expect, test, type Page } from '@playwright/test';
import { createCustomer, EAT_MS } from '../../src/sim/customers';
import type { Tile } from '../../src/sim/grid';
import type { CustomerKind } from '../../src/sim/vips';
import {
  coins,
  coinsFlying,
  freezeMidBurst,
  itemOfKind,
  noArrivals,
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

/** Seats a zombie of this kind that has just finished its Brain Burger, served without any wait. */
async function seatDoneEating(page: Page, kind: CustomerKind): Promise<Tile> {
  const chair = await itemOfKind(page, 'chair');
  const zombie = {
    ...createCustomer({ id: 0, chairId: chair.id, order: 'brainBurger', kind, pos: chair.tile }),
    facing: chair.facing,
    stage: 'eating' as const,
    eatingMs: EAT_MS,
  };
  await page.evaluate((z) => {
    const { state } = window.__session!;
    state.customers = [{ ...z, id: state.nextCustomerId++ }];
  }, zombie);
  return chair.tile;
}

test('a High Roller pays 100 times the tip in a burst of coins; others do not', async ({
  page,
}) => {
  const errors = await startGame(page);
  await noArrivals(page);
  const start = await coins(page);

  await seatDoneEating(page, 'normal');
  await expect.poll(() => coins(page)).toBe(start + 3);
  expect(await coinsFlying(page)).toBe(0);

  const paying = freezeMidBurst(page);
  const tile = await seatDoneEating(page, 'high-roller');
  expect(await paying).toBeGreaterThan(0);
  expect(await coins(page)).toBe(start + 3 + 102);
  await shotAround(page, tile, 'test-results/vip-coin-burst.png', 380);
  await page.screenshot({ path: 'test-results/vip-coin-burst-game.png' });

  // The coins fall and are gone.
  await page.evaluate(() => window.__game!.loop.wake());
  await expect.poll(() => coinsFlying(page)).toBe(0);
  expect(errors).toEqual([]);
});
