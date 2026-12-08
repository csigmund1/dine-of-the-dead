import { expect, test } from '@playwright/test';
import { furnitureFrame } from '../../src/game/furnitureArt';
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

test('the starting furniture is drawn with its real art, the chairs facing their tables', async ({
  page,
}) => {
  const errors = await startGame(page);
  const placed = await items(page);
  expect(placed.filter((i) => i.kind === 'chair').map((c) => c.facing)).toEqual([
    'rowMinus',
    'rowMinus',
  ]); // facing their tables
  expect(placed.length).toBeGreaterThan(0);
  for (const item of placed) {
    expect(await itemLook(page, item.id)).toEqual({
      texture: 'furniture',
      frame: furnitureFrame(item.kind, item.facing),
    });
  }
  await page.screenshot({ path: 'test-results/furniture-start.png' });
  expect(errors).toEqual([]);
});

test('in edit mode, curved arrows turn a table between its two front views', async ({ page }) => {
  const errors = await startGame(page);
  const canvas = page.locator('#game canvas');
  await enterEditMode(page);
  expect(await turnArrowScreenPos(page, 'right')).toBeNull(); // nothing selected yet

  const table = (await itemOnTile(page, 1, 3))!;
  await clickTile(page, table.tile);
  // Facing down-left, the table can only turn back to down-right: just the right arrow shows.
  expect(await turnArrowScreenPos(page, 'left')).toBeNull();
  await page.screenshot({ path: 'test-results/furniture-turn-arrows.png' });
  await canvas.click({ position: (await turnArrowScreenPos(page, 'right'))! });
  expect((await itemOnTile(page, 1, 3))?.facing).toBe('colPlus');
  expect(await selectedItemId(page)).toBe(table.id); // still selected, ready to turn again
  await expect
    .poll(() => itemLook(page, table.id))
    .toEqual({ texture: 'furniture', frame: 'table-se-0' });

  expect(await turnArrowScreenPos(page, 'right')).toBeNull();
  await page.screenshot({ path: 'test-results/furniture-turn-arrow-left.png' });
  await canvas.click({ position: (await turnArrowScreenPos(page, 'left'))! });
  await expect
    .poll(() => itemLook(page, table.id))
    .toEqual({ texture: 'furniture', frame: 'table-sw-0' });

  await page.getByRole('button', { name: 'Done' }).click();
  expect(await turnArrowScreenPos(page, 'right')).toBeNull();
  expect(errors).toEqual([]);
});

test('a chair turns all four ways, showing its back when it faces away', async ({ page }) => {
  const errors = await startGame(page);
  const canvas = page.locator('#game canvas');
  await enterEditMode(page);
  const chair = (await itemOnTile(page, 1, 4))!;
  await clickTile(page, chair.tile);
  expect(await turnArrowScreenPos(page, 'right')).not.toBeNull();

  // Clockwise from up-right (facing its table): down-right, down-left, up-left, and back.
  const views = ['se', 'sw', 'nw', 'ne'];
  for (const [i, view] of views.entries()) {
    await canvas.click({ position: (await turnArrowScreenPos(page, 'left'))! });
    await expect
      .poll(() => itemLook(page, chair.id))
      .toEqual({ texture: 'furniture', frame: `chair-${view}-0` });
    if (i === 2) await page.screenshot({ path: 'test-results/furniture-chair-nw.png' });
  }
  expect(errors).toEqual([]);
});
