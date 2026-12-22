import { expect, test } from '@playwright/test';
import { clickTile, cookbook, cookbookRecipe, itemOfKind, jar, startGame } from './helpers';

test('levelling up shows a banner, grants brains and teaches a recipe', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await expect(jar(page)).toHaveAccessibleName('Level 1, 0 of 10 XP');
  const brains = page.getByRole('button', { name: /^Brains/ });
  await expect(brains).toHaveAccessibleName('Brains, 0 points to spend');

  await page.getByRole('button', { name: 'Level up' }).click();
  const banner = page.getByRole('status');
  await expect(banner).toContainText('Level 2!');
  await expect(banner).toContainText('New recipe: Finger Fries');
  await expect(banner).toContainText('You can hire another worker');
  await expect(jar(page)).toHaveAccessibleName('Level 2, 0 of 40 XP');
  await expect(brains).toHaveAccessibleName('Brains, 3 points to spend');
  await page.screenshot({ path: 'test-results/level-up.png' });

  await clickTile(page, (await itemOfKind(page, 'stove')).tile);
  await cookbook(page).locator('.book-cover').first().getByRole('button', { name: 'Open' }).click();
  await expect(
    cookbookRecipe(page, 'Finger Fries').getByRole('button', { name: /^Cook/ }),
  ).toBeEnabled();
  await cookbook(page).getByRole('button', { name: 'Close' }).click();

  await expect(banner).toBeHidden({ timeout: 6000 }); // it goes away by itself
  expect(errors).toEqual([]);
});

test('the cheats are only there in dev mode', async ({ page }) => {
  await startGame(page, '');
  await expect(jar(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Level up' })).toHaveCount(0);
});
