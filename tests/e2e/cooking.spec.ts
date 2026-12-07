import { expect, test } from '@playwright/test';
import {
  clickTile,
  coins,
  enterEditMode,
  itemOfKind as item,
  selectedItemId,
  startGame,
} from './helpers';

const STOVE = { col: 1, row: 0 };

test('cook a dish from the stove menu and see it reach the counter', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=4');
  // No zombies, so every serving stays on the counter.
  await page.evaluate(() => (window.__session!.state.nextArrivalMs = 1e12));
  await expect(page.getByTestId('stats')).toHaveText(/Coins 100/);

  await clickTile(page, STOVE);
  const menu = page.getByRole('dialog', { name: 'Cook' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('listitem')).toHaveCount(1); // only Brain Bites is known
  await menu.getByRole('button', { name: /Brain Bites/ }).click();

  await expect(menu).toBeHidden();
  expect(await coins(page)).toBe(90);
  await expect(page.getByTestId('stats')).toHaveText(/Coins 90/);

  // The worker walks over, cooks (3 s in dev mode, 4x speed) and carries the pot to the counter.
  await expect
    .poll(async () => {
      const job = (await item(page, 'stove')).job;
      return !!job && job.remainingMs < job.totalMs;
    })
    .toBe(true);
  await expect
    .poll(async () => (await item(page, 'counter')).dish, { timeout: 10_000 })
    .toEqual({ recipeId: 'brainBites', servings: 8 });
  expect((await item(page, 'stove')).job).toBeUndefined();
  await expect(page.getByTestId('stats')).toHaveText(/XP 1/);
  expect(errors).toEqual([]);
});

test('a busy stove does not open the menu', async ({ page }) => {
  await startGame(page, '?dev');
  await clickTile(page, STOVE);
  await page.getByRole('button', { name: /Brain Bites/ }).click();
  await clickTile(page, STOVE);
  await expect(page.getByRole('dialog', { name: 'Cook' })).toBeHidden();
});

test('recipes you cannot afford are disabled', async ({ page }) => {
  await startGame(page, '?dev');
  await page.evaluate(() => (window.__session!.state.coins = 5));
  await clickTile(page, STOVE);
  await expect(page.getByRole('button', { name: /Brain Bites/ })).toBeDisabled();
});

test('tapping elsewhere closes the menu without cooking', async ({ page }) => {
  await startGame(page, '?dev');
  await clickTile(page, STOVE);
  await clickTile(page, { col: 4, row: 1 });
  await expect(page.getByRole('dialog', { name: 'Cook' })).toBeHidden();
  expect(await coins(page)).toBe(100);
});

test('in edit mode the stove is selected for moving instead of opening the menu', async ({
  page,
}) => {
  await startGame(page);
  await enterEditMode(page);
  await clickTile(page, STOVE);
  await expect(page.getByRole('dialog', { name: 'Cook' })).toBeHidden();
  expect(await selectedItemId(page)).toBe((await item(page, 'stove')).id);

  // Leaving edit mode clears the selection.
  await page.getByRole('button', { name: 'Done' }).click();
  expect(await selectedItemId(page)).toBeNull();
});
