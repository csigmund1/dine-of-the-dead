import { expect, test, type Page } from '@playwright/test';
import { createCustomer, EAT_MS, type Customer } from '../../src/sim/customers';
import type { Tile } from '../../src/sim/grid';
import { MAX_PILE } from '../../src/game/props';
import { xpForLevel } from '../../src/sim/levels';
import { GLUTTON_PLATE_MS } from '../../src/sim/vips';
import {
  carriedParts,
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
  propPile,
  shotAround,
  shotOfWorker,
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

/** Puts a zombie wanting Brain Burger on the first chair, the only one in; gives the chair's tile. */
async function seat(
  page: Page,
  zombie: Partial<Customer> & Pick<Customer, 'kind' | 'stage'>,
): Promise<Tile> {
  const chair = await itemOfKind(page, 'chair');
  const seated = {
    ...createCustomer({ id: 0, chairId: chair.id, order: 'brainBurger', pos: chair.tile }),
    facing: chair.facing,
    ...zombie,
  };
  await page.evaluate((z) => {
    const { state } = window.__session!;
    state.customers = [{ ...z, id: state.nextCustomerId++ }];
  }, seated);
  return chair.tile;
}

test("a Glutton's order shows ×N and is carried, eaten and left as piles", async ({ page }) => {
  const errors = await startGame(page);
  await noArrivals(page);
  await stockCounter(page, 12);
  const table = await itemOfKind(page, 'table');
  const slow = { timeout: 15_000, intervals: [50] };

  // Waiting, with no one to serve it yet: ×12 on its bubble.
  const staff = await workers(page);
  await page.evaluate((xp) => {
    const { state } = window.__session!;
    state.workers = [];
    // Far from the next level: the level-up banner would hide the table.
    Object.assign(state, { level: 5, xp });
  }, xpForLevel(5));
  const tile = await seat(page, { kind: 'glutton', stage: 'waiting', servings: 12 });
  const [glutton] = await customers(page);
  await expect.poll(async () => (await orderBubble(page, glutton!.id))?.count).toBe('×12');
  await shotAround(page, tile, 'test-results/vip-glutton-bubble.png', 380);

  // Carried as a pile, eaten plate by plate.
  await page.evaluate((all) => {
    window.__session!.state.workers = all;
  }, staff);
  await expect.poll(() => carriedParts(page), slow).toBe(MAX_PILE.hands);
  await expect
    .poll(async () => (await workers(page))[0]?.handling === null, slow) // picked up: on its way
    .toBe(true);
  await shotOfWorker(page, 'test-results/vip-glutton-carried.png');
  await expect
    .poll(() => propPile(page, table.id), slow)
    .toEqual({ parts: MAX_PILE.table, count: '×12' });
  await shotAround(page, tile, 'test-results/vip-glutton-pile.png', 380);
  expect(await orderBubble(page, glutton!.id)).toBeNull();
  const eat = (plates: number) =>
    page.evaluate((ms) => {
      window.__session!.state.customers[0]!.eatingMs = ms;
    }, plates * GLUTTON_PLATE_MS);
  await eat(9);
  await expect.poll(() => propPile(page, table.id)).toEqual({ parts: 3, count: '×3' });
  await shotAround(page, tile, 'test-results/vip-glutton-pile-3.png', 380);

  // The dirty plates: a pile on the table, then in the worker's hands.
  await page.evaluate(() => {
    window.__session!.state.workers = [];
  });
  await eat(12);
  await expect.poll(() => propPile(page, table.id)).toEqual({ parts: MAX_PILE.table, count: null });
  await shotAround(page, tile, 'test-results/vip-glutton-dirty.png', 380);
  await page.evaluate((all) => {
    window.__session!.state.workers = all;
  }, staff);
  await expect.poll(() => carriedParts(page), slow).toBe(MAX_PILE.hands);
  await expect.poll(async () => (await workers(page))[0]?.handling === null, slow).toBe(true);
  await shotOfWorker(page, 'test-results/vip-glutton-dirty-carried.png');
  expect(errors).toEqual([]);
});

test('a High Roller pays 100 times the tip in a burst of coins; others do not', async ({
  page,
}) => {
  const errors = await startGame(page);
  await noArrivals(page);
  const start = await coins(page);

  await seat(page, { kind: 'normal', stage: 'eating', eatingMs: EAT_MS });
  await expect.poll(() => coins(page)).toBe(start + 3);
  expect(await coinsFlying(page)).toBe(0);

  const paying = freezeMidBurst(page);
  const tile = await seat(page, { kind: 'high-roller', stage: 'eating', eatingMs: EAT_MS });
  expect(await paying).toBeGreaterThan(0);
  expect(await coins(page)).toBe(start + 3 + 102);
  await shotAround(page, tile, 'test-results/vip-coin-burst.png', 380);
  await page.screenshot({ path: 'test-results/vip-coin-burst-game.png' });

  // The coins fall and are gone.
  await page.evaluate(() => window.__game!.loop.wake());
  await expect.poll(() => coinsFlying(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('a Sous-Chef takes 2 h off the dish cooking as it sits down, and says which dish', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4&vip=sous-chef');
  await page.evaluate(() => {
    const state = window.__session!.state;
    state.workers = []; // nothing cooks on its own: the time left is what the cut leaves
    const stove = state.items.find((i) => i.kind === 'stove')!;
    stove.job = {
      recipeId: 'brainBurger',
      servings: 8,
      remainingMs: 5 * 3_600_000,
      totalMs: 6 * 3_600_000,
    };
  });
  await stockCounter(page, 1); // for one zombie: a second chef would cut the time again

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 20_000 })
    .toBe('waiting');
  await expect.poll(async () => (await customerLook(page))?.anim).toMatch(/^zombie-sous-chef:sit-/);
  for (const { kind, sprite } of await customerSprites(page)) {
    expect({ kind, sprite }).toEqual({ kind: 'sous-chef', sprite: 'zombie-sous-chef' });
  }
  await expect(page.locator('.notice-banner').last()).toHaveText(
    /^The Sous-Chef cut 2 h off .+\.$/,
  );
  const [chef] = await customers(page);
  const chair = (await items(page)).find((i) => i.id === chef!.chairId)!;
  await shotAround(page, chair.tile, 'test-results/vip-sous-chef-seated.png', 380);
  const left = await page.evaluate(
    () => window.__session!.state.items.find((i) => i.kind === 'stove')!.job!.remainingMs,
  );
  expect(left).toBe(3 * 3_600_000);
  await page.screenshot({ path: 'test-results/vip-sous-chef-notice.png' });
  expect(errors).toEqual([]);
});
