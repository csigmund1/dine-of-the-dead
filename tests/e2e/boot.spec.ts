import { expect, test } from '@playwright/test';

test('game boots and shows the title scene', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await expect(page.locator('#game canvas')).toBeVisible();
  await page.waitForFunction(() => window.__game?.scene.isActive('Boot'));

  expect(errors).toEqual([]);
});
