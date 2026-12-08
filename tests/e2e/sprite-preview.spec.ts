import { expect, test } from '@playwright/test';
import type { SpriteIndex } from '../../src/game/spriteIndex';
import { previewRows } from '../../src/preview/previewModel';

test('the sprite preview plays every packed animation in all four facings', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/sprites.html');
  await expect(page.locator('#status')).toHaveText(/views, loaded/);
  await expect(page.getByRole('heading', { name: /^worker — / })).toBeVisible();
  // Every packed animation, drafts included, in each view the preview model gives it.
  const index = (await (
    await page.request.get('/assets/sprites/index.json')
  ).json()) as SpriteIndex;
  const views = Object.values(index.sprites)
    .flatMap((entry) => previewRows(entry))
    .reduce((n, row) => n + row.views.length, 0);
  await expect(page.locator('figure')).toHaveCount(views);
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
