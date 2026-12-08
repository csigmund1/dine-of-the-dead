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

test('in edit mode, curved arrows round the selected item turn it', async ({ page }) => {
  const errors = await startGame(page);
  const canvas = page.locator('#game canvas');
  await enterEditMode(page);
  expect(await turnArrowScreenPos(page, 'right')).toBeNull(); // nothing selected yet

  const chair = (await itemOnTile(page, 1, 4))!;
  await clickTile(page, chair.tile);
  // Facing down-left, the chair can only turn back to down-right: just the right arrow shows.
  expect(await turnArrowScreenPos(page, 'left')).toBeNull();
  const right = (await turnArrowScreenPos(page, 'right'))!;
  await page.screenshot({ path: 'test-results/furniture-turn-arrows.png' });
  await canvas.click({ position: right });
  expect((await itemOnTile(page, 1, 4))?.facing).toBe('colPlus');
  expect(await selectedItemId(page)).toBe(chair.id); // still selected, ready to turn again
  await expect
    .poll(() => itemLook(page, chair.id))
    .toEqual({ texture: 'furniture', frame: 'chair-se-0' });

  expect(await turnArrowScreenPos(page, 'right')).toBeNull();
  await page.screenshot({ path: 'test-results/furniture-turn-arrow-left.png' });
  await canvas.click({ position: (await turnArrowScreenPos(page, 'left'))! });
  await expect
    .poll(() => itemLook(page, chair.id))
    .toEqual({ texture: 'furniture', frame: 'chair-sw-0' });

  await page.getByRole('button', { name: 'Done' }).click();
  expect(await turnArrowScreenPos(page, 'right')).toBeNull();
  expect(errors).toEqual([]);
});
