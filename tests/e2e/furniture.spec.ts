import { expect, test } from '@playwright/test';
import { clickTile, enterEditMode, itemLook, itemOnTile, items, startGame } from './helpers';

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

test('in edit mode, Turn switches the selected item between its two facings', async ({ page }) => {
  const errors = await startGame(page);
  const turn = page.getByRole('button', { name: 'Turn' });
  await expect(turn).toBeHidden();

  await enterEditMode(page);
  await expect(turn).toBeHidden(); // nothing selected yet
  const chair = (await itemOnTile(page, 1, 4))!;
  await clickTile(page, chair.tile);
  await turn.click();
  expect((await itemOnTile(page, 1, 4))?.facing).toBe('colPlus');
  await expect
    .poll(() => itemLook(page, chair.id))
    .toEqual({ texture: 'furniture', frame: 'chair-se-0' });
  await page.screenshot({ path: 'test-results/furniture-turned.png' });

  await turn.click();
  await expect
    .poll(() => itemLook(page, chair.id))
    .toEqual({ texture: 'furniture', frame: 'chair-sw-0' });

  await page.getByRole('button', { name: 'Done' }).click();
  await expect(turn).toBeHidden();
  expect(errors).toEqual([]);
});
