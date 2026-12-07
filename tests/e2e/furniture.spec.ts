import { expect, test } from '@playwright/test';
import { itemLook, items, startGame } from './helpers';

test('the starting furniture is drawn with its real art, facing down-left', async ({ page }) => {
  const errors = await startGame(page);
  const placed = await items(page);
  expect(placed.length).toBeGreaterThan(0);
  for (const item of placed) {
    expect(await itemLook(page, item.id)).toEqual({
      texture: 'furniture',
      frame: `${item.kind}-sw-0`,
    });
  }
  await page.screenshot({ path: 'test-results/furniture-start.png' });
  expect(errors).toEqual([]);
});
