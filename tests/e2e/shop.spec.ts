import { expect, test } from '@playwright/test';
import { arrowScreenPos, coins, items, selectedItemId, startGame } from './helpers';

test('buying a table places it, selected in edit mode, ready to move', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  const before = (await items(page)).length;

  await page.getByRole('button', { name: 'Shop' }).click();
  const shop = page.getByRole('dialog', { name: 'Shop' });
  await expect(shop.getByRole('button', { name: /Stove/ })).toBeDisabled();
  await expect(shop.getByRole('button', { name: /Stove/ })).toContainText('Unlocks at level 2');
  await shop.getByRole('button', { name: /Table — 60 coins/ }).click();

  await expect(shop).toBeHidden();
  const all = await items(page);
  expect(all).toHaveLength(before + 1);
  const table = all.at(-1)!;
  expect(table.kind).toBe('table');
  expect(await coins(page)).toBe(40);
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible(); // in edit mode
  expect(await selectedItemId(page)).toBe(table.id);
  expect(await arrowScreenPos(page, 'colPlus')).not.toBeNull();
  await page.screenshot({ path: 'test-results/shop-bought.png' });
  expect(errors).toEqual([]);
});

test('levelling up opens new items in the shop', async ({ page }) => {
  await startGame(page, '?dev');
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(page.getByRole('status')).toContainText('New in the shop: Stove');
  await page.getByRole('button', { name: '+100 coins' }).click();
  await page.getByRole('button', { name: 'Shop' }).click();
  const shop = page.getByRole('dialog', { name: 'Shop' });
  await expect(shop.getByRole('button', { name: /Stove — 150 coins/ })).toBeEnabled();
  await page.screenshot({ path: 'test-results/shop-menu.png' });
});
