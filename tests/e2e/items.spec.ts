import { expect, test } from '@playwright/test';
import { nearestTile } from '../../src/sim/grid';
import {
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
  workers,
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
  await expect.poll(async () => (await itemDepth(page, chair.id))!).toBeLessThan(before!);

  await page.evaluate(() => window.__session!.save(Date.now()));
  await page.reload();
  await waitForScene(page);
  expect((await itemOnTile(page, 0, 0))?.id).toBe(chair.id);
});

test('dragging an item snaps it to the tile where it is dropped', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const counter = (await itemOnTile(page, 3, 0))!;
  await dragBetweenTiles(page, counter.tile, { col: 3, row: 2 }); // its front, (3,3), is clear
  expect((await itemOnTile(page, 3, 2))?.id).toBe(counter.id);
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

test('an item cannot be dropped on the tile the worker stands on', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  const workerTile = nearestTile((await workers(page))[0]!.pos);
  const table = (await itemOnTile(page, 1, 3))!;
  await dragBetweenTiles(page, table.tile, workerTile);
  expect((await itemOnTile(page, 1, 3))?.id).toBe(table.id);
});

test('an item cannot be moved where it would cut another off from the door', async ({ page }) => {
  await startGame(page);
  // The sink in the corner at (5,0) keeps one open side, (5,1), once (4,0) is taken.
  await page.evaluate(() => {
    const state = window.__session!.state;
    const look = { facing: 'rowPlus', set: 'grimy' } as const;
    state.items.push(
      { ...look, id: 90, kind: 'counter', tile: { col: 4, row: 0 } },
      { ...look, id: 91, kind: 'table', tile: { col: 5, row: 2 }, dirtyPlates: 0 },
    );
  });
  await enterEditMode(page);
  await clickTile(page, { col: 5, row: 2 });
  expect(await selectedItemId(page)).toBe(91);

  await dragBetweenTiles(page, { col: 5, row: 2 }, { col: 5, row: 1 });
  expect((await itemOnTile(page, 5, 2))?.id).toBe(91); // the drop was refused
});
