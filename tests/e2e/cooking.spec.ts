import { expect, test } from '@playwright/test';
import {
  clickTile,
  coinStack,
  coins,
  cookAt,
  cookbook,
  cookbookRecipe,
  enterEditMode,
  itemOfKind as item,
  jar,
  leaveEditMode,
  noArrivals,
  openBook,
  selectedItemId,
  startGame,
} from './helpers';

const STOVE = { col: 1, row: 0 };

test('tapping the stove opens the cookbook for it; a dish cooked there reaches the counter', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4');
  // No zombies, so every serving stays on the counter.
  await noArrivals(page);
  await expect(coinStack(page)).toHaveAccessibleName('100 coins');

  await clickTile(page, STOVE);
  const book = cookbook(page);
  await expect(book).toContainText('Cook on this stove');
  await page.screenshot({ path: 'test-results/cooking-stove-shelf.png' });
  await openBook(page);
  await page.screenshot({ path: 'test-results/cooking-stove-book.png' });
  await cookbookRecipe(page, 'Brain Burger').getByRole('button', { name: /^Cook/ }).click();

  await expect(book).toBeHidden();
  expect(await coins(page)).toBe(90);
  await expect(coinStack(page)).toHaveAccessibleName('90 coins');

  // The worker walks over, cooks (3 s in dev mode, 4x speed) and carries the pot to the counter.
  await expect
    .poll(async () => {
      const job = (await item(page, 'stove')).job;
      return !!job && job.remainingMs < job.totalMs;
    })
    .toBe(true);
  await expect
    .poll(async () => (await item(page, 'counter')).dish, { timeout: 10_000 })
    .toEqual({ recipeId: 'brainBurger', servings: 8 });
  expect((await item(page, 'stove')).job).toBeUndefined();
  await expect(jar(page)).toHaveAccessibleName(/^Level \d+, [1-9]/);
  expect(errors).toEqual([]);
});

test('a pie or a pizza cooks on the stove like any other dish', async ({ page }) => {
  await startGame(page, '?dev&preset=mid');
  await page.evaluate(() => {
    for (const item of window.__session!.state.items) if (item.kind === 'stove') delete item.job;
  });
  await clickTile(page, STOVE);
  await openBook(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const pizza = cookbookRecipe(page, 'Spider Pizza Slice');
  await expect(pizza).toContainText('Stove');
  await page.screenshot({ path: 'test-results/cooking-pizza.png' });
  await pizza.getByRole('button', { name: /^Cook/ }).click();
  expect((await item(page, 'stove')).job?.recipeId).toBe('spiderPizzaSlice');
});

test('a busy stove does not open the cookbook', async ({ page }) => {
  await startGame(page, '?dev');
  await cookAt(page, STOVE);
  await clickTile(page, STOVE);
  await expect(cookbook(page)).toBeHidden();
});

test('recipes you cannot afford are disabled', async ({ page }) => {
  await startGame(page, '?dev');
  await page.evaluate(() => (window.__session!.state.coins = 5));
  await clickTile(page, STOVE);
  await openBook(page);
  const cook = cookbookRecipe(page, 'Brain Burger').getByRole('button', { name: /^Cook/ });
  await expect(cook).toBeDisabled();
  await expect(cookbookRecipe(page, 'Brain Burger')).toContainText('Not enough coins');
});

test('tapping elsewhere closes the cookbook without cooking', async ({ page }) => {
  await startGame(page, '?dev');
  await clickTile(page, STOVE);
  await expect(cookbook(page)).toBeVisible();
  // The cookbook covers the middle of the screen; tap the floor beside it.
  const box = (await cookbook(page).boundingBox())!;
  await page.mouse.click(box.x / 2, box.y + box.height / 2);
  await expect(cookbook(page)).toBeHidden();
  expect(await coins(page)).toBe(100);
});

test('in edit mode the stove is selected for moving instead of opening the cookbook', async ({
  page,
}) => {
  await startGame(page);
  await enterEditMode(page);
  await clickTile(page, STOVE);
  await expect(cookbook(page)).toBeHidden();
  expect(await selectedItemId(page)).toBe((await item(page, 'stove')).id);

  // Leaving edit mode clears the selection.
  await leaveEditMode(page);
  expect(await selectedItemId(page)).toBeNull();
});
