import { expect, test } from '@playwright/test';
import { groundRange } from '../../src/game/backdrop';
import { worldToTile } from '../../src/game/iso';
import {
  cameraZoom,
  drag,
  zoomRightOut,
  enterEditMode,
  selectedTile as selected,
  startGame,
  tileScreenPos,
} from './helpers';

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
  const from = { x: box.x + start.x, y: box.y + start.y };
  await drag(page, from, { x: from.x + 60, y: from.y + 30 });

  expect(await selected(page)).toBeNull();
  const after = await tileScreenPos(page, { col: 2, row: 2 });
  expect(after.x - start.x).toBeCloseTo(60, -1);
  expect(after.y - start.y).toBeCloseTo(30, -1);
});

test('zooming out and panning never show past the edge of the ground', async ({ page }) => {
  await startGame(page);
  await zoomRightOut(page);
  const zoom = await cameraZoom(page);
  const { width, height } = page.viewportSize()!;
  const ground = groundRange(6);

  // Towards each corner of the screen (-1 left/up, 1 right/down), well past the ground's edge.
  for (const [name, sx, sy] of [
    ['ne', 1, -1],
    ['sw', -1, 1],
    ['nw', -1, -1],
    ['se', 1, 1],
  ] as const) {
    const ahead = { x: width / 2 + sx * 500, y: height / 2 + sy * 250 };
    const behind = { x: width / 2 - sx * 500, y: height / 2 - sy * 250 };
    for (let i = 0; i < 3; i++) await drag(page, ahead, behind);
    const corner = { x: sx < 0 ? 0 : width, y: sy < 0 ? 0 : height };
    const origin = await tileScreenPos(page, { col: 0, row: 0 });
    const { col, row } = worldToTile({
      x: (corner.x - origin.x) / zoom,
      y: (corner.y - origin.y) / zoom,
    });
    expect(ground).toContain(col);
    expect(ground).toContain(row);
    // It did get near the edge: three more tiles that way would be off the ground.
    const past = [col - 3, col + 3, row - 3, row + 3].some((t) => !ground.includes(t));
    expect(past).toBe(true);
    await page.screenshot({ path: `test-results/ground-edge-${name}.png` });
  }
});
