import { expect, test } from '@playwright/test';
import { startGame } from './helpers';

test('the cookbook shows exactly what is unlocked, and follows level-ups', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await page.getByRole('button', { name: 'Cookbook' }).click();
  const book = page.getByRole('dialog', { name: 'Cookbook' });
  const entries = book.getByRole('listitem');
  await expect(entries).toHaveCount(4);
  await expect(entries.nth(0)).toContainText('Brain Bites');
  await expect(entries.nth(0)).toContainText('Stove · 10 coins · 1 XP per pot');
  await expect(entries.nth(0)).toContainText('8 servings · 2 each');
  await expect(entries.nth(1)).toContainText('???');
  await expect(entries.nth(1)).not.toContainText('Finger Fries'); // locked names stay hidden
  await expect(entries.nth(1)).toContainText('Unlocks at level 2');
  await expect(entries.nth(1)).not.toContainText('coins');
  await expect(entries.nth(3)).toContainText('Unlocks at level 6');
  await page.screenshot({ path: 'test-results/cookbook-start.png' });

  await book.getByRole('button', { name: 'Close' }).click();
  await expect(book).toBeHidden();

  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(page.getByRole('status')).toContainText('New recipe: Finger Fries');
  await page.getByRole('button', { name: 'Cookbook' }).click();
  await expect(entries.nth(1)).toContainText('Finger Fries');
  await expect(entries.nth(1)).toContainText('Stove · 40 coins');
  await expect(entries.nth(1)).not.toContainText('Unlocks at level');
  await expect(entries.nth(2)).toContainText('Unlocks at level 4');
  await page.screenshot({ path: 'test-results/cookbook-level-2.png' });
  expect(errors).toEqual([]);
});
