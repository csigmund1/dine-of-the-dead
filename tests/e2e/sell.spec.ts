import { expect, test, type Page } from '@playwright/test';
import {
  clickTile,
  coins,
  enterEditMode,
  itemOfKind,
  itemOnTile,
  items,
  leaveEditMode,
  noArrivals,
  selectedItemId,
  startGame,
} from './helpers';

const sellTag = (page: Page) => page.getByRole('group', { name: 'Sell' });
const onTag = (page: Page, name: string | RegExp) => sellTag(page).getByRole('button', { name });

test('furniture is sold in edit mode for half its price, after asking', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await noArrivals(page);
  const table = (await itemOnTile(page, 1, 3))!;
  await clickTile(page, table.tile);
  await expect(sellTag(page)).toBeHidden(); // only in edit mode

  await enterEditMode(page);
  await onTag(page, 'Sell. Tap something to sell it.').click();
  await expect(page.locator('.notice-banner')).toHaveText('Tap something to sell it.');
  await page.screenshot({ path: 'test-results/sell-nothing.png' });
  await clickTile(page, table.tile);
  const sell = onTag(page, 'Sell Grimy table for 30 coins');
  await expect(sell).toBeVisible();
  await page.screenshot({ path: 'test-results/sell-tag.png' });
  await sell.click();
  await page.screenshot({ path: 'test-results/sell-asks.png' });
  await onTag(page, 'No, keep it').click();
  await expect(sell).toBeVisible();
  expect(await selectedItemId(page)).toBe(table.id); // a press on the tag is not one on the floor

  const [before, count] = [await coins(page), (await items(page)).length];
  await sell.click();
  await onTag(page, /^Yes/).click();
  expect(await coins(page)).toBe(before + 30);
  expect(await items(page)).toHaveLength(count - 1);
  expect(await itemOnTile(page, 1, 3)).toBeUndefined();
  await expect(onTag(page, /^Sell\./)).toBeVisible();
  expect(await selectedItemId(page)).toBeNull();
  await page.screenshot({ path: 'test-results/sell-sold.png' });

  // The other table is now the only one.
  const last = await itemOfKind(page, 'table');
  await clickTile(page, last.tile);
  await onTag(page, /^Sell Grimy table/).click();
  await expect(page.locator('.notice-banner').last()).toHaveText(
    'Your only table has to stay. Buy another first.',
  );
  await expect(onTag(page, /^Yes/)).toHaveCount(0);
  await page.screenshot({ path: 'test-results/sell-only-one.png' });
  expect(errors).toEqual([]);
});

test('picking something else drops the question, and leaving edit mode takes the tag away', async ({
  page,
}) => {
  await startGame(page, '?dev&preset=late');
  await noArrivals(page);
  await enterEditMode(page);
  // Not the one beside it: the first one's turn arrow reaches onto that tile.
  const [first, , second] = (await items(page)).filter(({ kind }) => kind === 'chair');
  await clickTile(page, first!.tile);
  await onTag(page, /^Sell Midnight chair/).click();
  await clickTile(page, second!.tile);
  await expect(onTag(page, /^Yes/)).toHaveCount(0);
  await expect(onTag(page, /^Sell Midnight chair/)).toBeVisible();
  await leaveEditMode(page);
  await expect(sellTag(page)).toBeHidden();
});

test('a counter with food on it is not sold', async ({ page }) => {
  await startGame(page, '?dev&preset=late');
  await noArrivals(page);
  const counter = await itemOfKind(page, 'counter');
  await page.evaluate((id) => {
    const found = window.__session!.state.items.find((item) => item.id === id);
    if (found?.kind === 'counter') found.dish = { recipeId: 'brainBurger', servings: 3 };
  }, counter.id);
  await enterEditMode(page);
  await clickTile(page, counter.tile);
  await onTag(page, /There is food on it\.$/).click();
  await expect(page.locator('.notice-banner')).toHaveText('There is food on it.');
  expect((await items(page)).some(({ id }) => id === counter.id)).toBe(true);
});

for (const [name, width, height] of [
  ['upright', 390, 844],
  ['sideways', 667, 375],
] as const)
  test(`the tag can be pressed on a phone held ${name}, and covers no furniture`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await startGame(page, '?dev');
    await noArrivals(page);
    await enterEditMode(page);
    for (const { tile, kind } of await items(page)) {
      await clickTile(page, tile);
      const sell = onTag(page, new RegExp(`^Sell Grimy ${kind}`));
      await expect(sell).toBeInViewport({ ratio: 0.99 });
      const box = (await sell.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
      await sell.click({ trial: true });
      if (kind === 'table') {
        await page.screenshot({ path: `test-results/sell-phone-${name}.png` });
      }
    }
  });
