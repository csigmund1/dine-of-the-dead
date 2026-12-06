import { expect, test, type Page } from '@playwright/test';
import type { PlacedItem } from '../../src/sim/items';
import { clickTile, itemDepth, selectedItemId, startGame, waitForScene } from './helpers';

const items = (page: Page): Promise<PlacedItem[]> =>
  page.evaluate(() => window.__session!.state.items);

const itemOnTile = async (page: Page, col: number, row: number) =>
  (await items(page)).find((i) => i.tile.col === col && i.tile.row === row);

test('starting furniture is drawn back-to-front', async ({ page }) => {
  const errors = await startGame(page);
  const list = await items(page);
  expect(list.length).toBe(6);

  const depths = await Promise.all(list.map((i) => itemDepth(page, i.id)));
  list.forEach((item, idx) => {
    list.forEach((other, j) => {
      const nearer = item.tile.col + item.tile.row > other.tile.col + other.tile.row;
      if (nearer) expect(depths[idx]!).toBeGreaterThan(depths[j]!);
    });
  });
  expect(errors).toEqual([]);
});

test('tap an item, then a free tile, to move it', async ({ page }) => {
  await startGame(page);
  const table = (await itemOnTile(page, 1, 3))!;
  expect(table.kind).toBe('table');

  await clickTile(page, { col: 1, row: 3 });
  expect(await selectedItemId(page)).toBe(table.id);

  await clickTile(page, { col: 2, row: 2 });
  expect((await itemOnTile(page, 2, 2))?.id).toBe(table.id);
  expect(await itemOnTile(page, 1, 3)).toBeUndefined();
  expect(await selectedItemId(page)).toBeNull();
});

test('tapping another item switches selection instead of stacking', async ({ page }) => {
  await startGame(page);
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
  const chair = (await itemOnTile(page, 4, 4))!;
  const before = await itemDepth(page, chair.id);

  await clickTile(page, chair.tile);
  await clickTile(page, { col: 0, row: 0 });
  await page.waitForTimeout(50);
  const after = await itemDepth(page, chair.id);
  expect(after!).toBeLessThan(before!);

  await page.evaluate(() => window.__session!.save(Date.now()));
  await page.reload();
  await waitForScene(page);
  expect((await itemOnTile(page, 0, 0))?.id).toBe(chair.id);
});
