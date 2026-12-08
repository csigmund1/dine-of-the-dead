import { expect, test } from '@playwright/test';
import {
  clickTile,
  enterEditMode,
  itemLook,
  itemOnTile,
  items,
  selectedItemId,
  startGame,
  turnArrowScreenPos,
} from './helpers';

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

test('in edit mode, the turn arrow above the selected item turns it', async ({ page }) => {
  const errors = await startGame(page);
  const canvas = page.locator('#game canvas');
  await enterEditMode(page);
  expect(await turnArrowScreenPos(page)).toBeNull(); // nothing selected yet

  const chair = (await itemOnTile(page, 1, 4))!;
  await clickTile(page, chair.tile);
  const arrow = (await turnArrowScreenPos(page))!;
  await page.screenshot({ path: 'test-results/furniture-turn-arrow.png' });
  await canvas.click({ position: arrow });
  expect((await itemOnTile(page, 1, 4))?.facing).toBe('colPlus');
  expect(await selectedItemId(page)).toBe(chair.id); // still selected, ready to turn again
  await expect
    .poll(() => itemLook(page, chair.id))
    .toEqual({ texture: 'furniture', frame: 'chair-se-0' });

  await canvas.click({ position: arrow });
  await expect
    .poll(() => itemLook(page, chair.id))
    .toEqual({ texture: 'furniture', frame: 'chair-sw-0' });

  await page.getByRole('button', { name: 'Done' }).click();
  expect(await turnArrowScreenPos(page)).toBeNull();
  expect(errors).toEqual([]);
});
