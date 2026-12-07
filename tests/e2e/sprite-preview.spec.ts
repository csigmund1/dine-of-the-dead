import { expect, test } from '@playwright/test';

test('the sprite preview plays every packed animation in all four facings', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/sprites.html');
  await expect(page.locator('#status')).toHaveText(/views, loaded/);
  await expect(page.getByRole('heading', { name: /worker/ })).toBeVisible();
  // Worker: still idle, fidget and walk, each in SE, SW, NE, NW.
  await expect(page.locator('figure')).toHaveCount(12);
  await expect(page.locator('figcaption').first()).toHaveText('SE');

  // Pausing stops the animation; Step moves it on by one frame.
  await page.getByRole('button', { name: 'Pause' }).click();
  const canvas = page.locator('.row', { hasText: 'walk' }).locator('canvas').first();
  const before = await canvas.screenshot();
  expect(await canvas.screenshot()).toEqual(before);
  await page.getByRole('button', { name: 'Step ▸' }).click();
  expect(await canvas.screenshot()).not.toEqual(before);

  await page.screenshot({ path: 'test-results/sprite-preview.png', fullPage: true });
  expect(errors).toEqual([]);
});
