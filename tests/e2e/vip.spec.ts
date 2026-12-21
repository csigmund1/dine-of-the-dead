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
  workers,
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

test('a Glutton orders a pile, is served it in one trip, pays for it all and leaves the plates', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4&vip=glutton');
  await stockCounter(page, 6);
  await expect.poll(async () => (await customers(page)).length, { timeout: 15_000 }).toBe(1);
  await noArrivals(page);
  const [glutton] = await customers(page);
  const { servings } = glutton!;
  expect(servings).toBeGreaterThanOrEqual(5);
  await expect
    .poll(async () => (await workers(page))[0]?.carrying, { timeout: 20_000, intervals: [50] })
    .toEqual({ kind: 'serving', recipeId: 'brainBurger', count: servings });
  await expect
    .poll(async () => (await customerLook(page))?.anim, { timeout: 15_000 })
    .toMatch(/^zombie-glutton:eat-/);
  const { chairId } = (await customers(page))[0]!; // picked at the door, so only known now
  const chair = (await items(page)).find((i) => i.id === chairId)!;
  await shotAround(page, chair.tile, 'test-results/vip-glutton-eating.png', 380);

  const before = await coins(page);
  const dirtyPlates = async () =>
    (await items(page)).reduce((n, i) => n + (i.kind === 'table' ? i.dirtyPlates : 0), 0);
  await expect.poll(dirtyPlates, { timeout: 15_000, intervals: [50] }).toBe(servings);
  // Each serving's price (2) and most of its tip (1): it hardly waited.
  expect((await coins(page)) - before).toBeGreaterThan(servings * 2);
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
