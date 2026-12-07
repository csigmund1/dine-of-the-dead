import { expect, test } from '@playwright/test';
import {
  arrowScreenPos,
  clickTile,
  enterEditMode,
  dragBetweenTiles,
  itemDepth,
  itemOnTile,
  items,
  selectedItemId,
  startGame,
  tileScreenPos,
  waitForScene,
} from './helpers';

test('starting furniture is drawn back-to-front', async ({ page }) => {
  const errors = await startGame(page);
  const list = await items(page);
  expect(list.length).toBe(7);

  const depths = await Promise.all(list.map((i) => itemDepth(page, i.id)));
  list.forEach((item, idx) => {
    list.forEach((other, j) => {
      const nearer = item.tile.col + item.tile.row > other.tile.col + other.tile.row;
      if (nearer) expect(depths[idx]!).toBeGreaterThan(depths[j]!);
    });
  });
  expect(errors).toEqual([]);
});

test('tapping empty floor deselects an item without moving it', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const table = (await itemOnTile(page, 1, 3))!;
  expect(table.kind).toBe('table');

  await clickTile(page, table.tile);
  expect(await selectedItemId(page)).toBe(table.id);

  await clickTile(page, { col: 3, row: 2 });
  expect((await itemOnTile(page, 1, 3))?.id).toBe(table.id);
  expect(await itemOnTile(page, 3, 2)).toBeUndefined();
  expect(await selectedItemId(page)).toBeNull();
});

test('tapping the selected item again deselects it', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const table = (await itemOnTile(page, 1, 3))!;
  await clickTile(page, table.tile);
  await clickTile(page, table.tile);
  expect(await selectedItemId(page)).toBeNull();
});

test('tapping another item switches selection instead of stacking', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const stove = (await itemOnTile(page, 1, 0))!;
  const counter = (await itemOnTile(page, 3, 0))!;

  await clickTile(page, stove.tile);
  await clickTile(page, counter.tile);

  expect((await itemOnTile(page, 1, 0))?.id).toBe(stove.id);
  expect((await itemOnTile(page, 3, 0))?.id).toBe(counter.id);
  expect(await selectedItemId(page)).toBe(counter.id);
});

test('a moved item is redrawn at its new depth and survives a reload', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const chair = (await itemOnTile(page, 4, 4))!;
  const before = await itemDepth(page, chair.id);

  await dragBetweenTiles(page, chair.tile, { col: 0, row: 0 });
  await page.waitForTimeout(50);
  const after = await itemDepth(page, chair.id);
  expect(after!).toBeLessThan(before!);

  await page.evaluate(() => window.__session!.save(Date.now()));
  await page.reload();
  await waitForScene(page);
  expect((await itemOnTile(page, 0, 0))?.id).toBe(chair.id);
});

test('arrows appear around a selected item and nudge it one tile', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const table = (await itemOnTile(page, 1, 3))!;
  expect(await arrowScreenPos(page, 'colPlus')).toBeNull(); // nothing selected yet

  await clickTile(page, table.tile);
  const canvas = page.locator('#game canvas');

  await canvas.click({ position: (await arrowScreenPos(page, 'colPlus'))! });
  expect((await itemOnTile(page, 2, 3))?.id).toBe(table.id);
  await canvas.click({ position: (await arrowScreenPos(page, 'colPlus'))! });
  expect((await itemOnTile(page, 3, 3))?.id).toBe(table.id);
  await canvas.click({ position: (await arrowScreenPos(page, 'rowMinus'))! });
  expect((await itemOnTile(page, 3, 2))?.id).toBe(table.id);
  expect(await selectedItemId(page)).toBe(table.id);
});

test('arrows are hidden where the item cannot go', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  // The stove at (1,0) sits on the back edge: nothing beyond row 0.
  await clickTile(page, { col: 1, row: 0 });
  expect(await arrowScreenPos(page, 'rowMinus')).toBeNull();
  expect(await arrowScreenPos(page, 'colPlus')).not.toBeNull();

  // The chair at (1,4) has its table directly behind it at (1,3).
  await clickTile(page, { col: 1, row: 4 });
  expect(await arrowScreenPos(page, 'rowMinus')).toBeNull();
});

test('dragging an item snaps it to the tile where it is dropped', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const counter = (await itemOnTile(page, 3, 0))!;
  await dragBetweenTiles(page, counter.tile, { col: 4, row: 2 });
  expect((await itemOnTile(page, 4, 2))?.id).toBe(counter.id);
  expect(await itemOnTile(page, 3, 0)).toBeUndefined();
  expect(await selectedItemId(page)).toBe(counter.id);
});

test('dropping an item on an occupied tile puts it back', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const counter = (await itemOnTile(page, 3, 0))!;
  const stove = (await itemOnTile(page, 1, 0))!;
  const camBefore = await tileScreenPos(page, { col: 0, row: 0 });

  await dragBetweenTiles(page, counter.tile, stove.tile);

  expect((await itemOnTile(page, 3, 0))?.id).toBe(counter.id);
  expect((await itemOnTile(page, 1, 0))?.id).toBe(stove.id);
  // Dragging an item never pans the camera.
  expect(await tileScreenPos(page, { col: 0, row: 0 })).toEqual(camBefore);
});

test('no arrow points at the tile the worker stands on', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  // Worker starts at (2,2); move the table at (1,3) to (2,3), right in front of it.
  await clickTile(page, { col: 1, row: 3 });
  await page.locator('#game canvas').click({ position: (await arrowScreenPos(page, 'colPlus'))! });
  expect(await arrowScreenPos(page, 'rowMinus')).toBeNull();
});

test('an item cannot be moved where it would cut another off from the door', async ({ page }) => {
  await startGame(page);
  // The sink in the corner at (5,0) keeps one open side, (5,1), once (4,0) is taken.
  await page.evaluate(() => {
    const state = window.__session!.state;
    state.items.push(
      { id: 90, kind: 'counter', tile: { col: 4, row: 0 }, facing: 'rowPlus' },
      { id: 91, kind: 'table', tile: { col: 5, row: 2 }, facing: 'rowPlus', dirtyPlates: 0 },
    );
  });
  await enterEditMode(page);
  await clickTile(page, { col: 5, row: 2 });
  expect(await selectedItemId(page)).toBe(91);
  expect(await arrowScreenPos(page, 'rowMinus')).toBeNull(); // onto (5,1): would seal the sink in
  expect(await arrowScreenPos(page, 'colMinus')).not.toBeNull();
  await page.screenshot({ path: 'test-results/cut-off-arrows.png' });

  await dragBetweenTiles(page, { col: 5, row: 2 }, { col: 5, row: 1 });
  expect((await itemOnTile(page, 5, 2))?.id).toBe(91); // the drop was refused
});
