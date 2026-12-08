import { expect, test } from '@playwright/test';
import { enterEditMode, selectedTile as selected, startGame, tileScreenPos } from './helpers';

test('clicking a tile selects exactly that tile', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const canvas = page.locator('#game canvas');
  for (const tile of [
    { col: 0, row: 0 },
    { col: 5, row: 0 },
    { col: 0, row: 5 },
    { col: 5, row: 5 },
    { col: 2, row: 3 },
  ]) {
    await canvas.click({ position: await tileScreenPos(page, tile) });
    expect(await selected(page)).toEqual(tile);
  }
});

test('clicking off the floor clears the selection', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const canvas = page.locator('#game canvas');
  await canvas.click({ position: await tileScreenPos(page, { col: 1, row: 1 }) });
  expect(await selected(page)).not.toBeNull();
  await canvas.click({ position: { x: 5, y: 5 } });
  expect(await selected(page)).toBeNull();
});

test('dragging pans the camera instead of selecting', async ({ page }) => {
  await startGame(page);
  const start = await tileScreenPos(page, { col: 2, row: 2 });
  const box = (await page.locator('#game canvas').boundingBox())!;
  await page.mouse.move(box.x + start.x, box.y + start.y);
  await page.mouse.down();
  await page.mouse.move(box.x + start.x + 60, box.y + start.y + 30, { steps: 5 });
  await page.mouse.up();

  expect(await selected(page)).toBeNull();
  const after = await tileScreenPos(page, { col: 2, row: 2 });
  expect(after.x - start.x).toBeCloseTo(60, -1);
  expect(after.y - start.y).toBeCloseTo(30, -1);
});
