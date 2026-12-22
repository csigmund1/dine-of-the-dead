import { expect, test, type Page } from '@playwright/test';
import { nearestTile } from '../../src/sim/grid';
import type { Worker } from '../../src/sim/workers';
import {
  clickTile,
  coins,
  dragBetweenTiles,
  enterEditMode,
  itemOfKind,
  startGame,
  workers,
} from './helpers';

const worker = (page: Page): Promise<Worker> =>
  page.evaluate(() => window.__session!.state.workers[0]!);

test('clicking an empty tile in dev mode sends the worker there', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=4');
  const start = await worker(page);
  expect(start.pos).toEqual({ col: 2, row: 2 });

  await clickTile(page, { col: 5, row: 5 });
  await expect
    .poll(async () => {
      const w = await worker(page);
      return { pos: w.pos, walking: w.path.length > 0 };
    })
    .toEqual({ pos: { col: 5, row: 5 }, walking: false });
  expect((await worker(page)).facing).toMatch(/Plus$/); // walked toward the viewer
  expect(errors).toEqual([]);
});

test('the worker walks around furniture to reach a tile behind it', async ({ page }) => {
  await startGame(page, '?dev&speed=4');
  // The table at (1,3) and chair at (1,4) sit between the worker and (0,4).
  await clickTile(page, { col: 0, row: 4 });
  const visited = new Set<string>();
  await expect
    .poll(
      async () => {
        const w = await worker(page);
        const t = nearestTile(w.pos);
        visited.add(`${t.col},${t.row}`);
        return `${w.pos.col},${w.pos.row}`;
      },
      { intervals: [20] },
    )
    .toBe('0,4');
  expect(visited.has('1,3')).toBe(false);
  expect(visited.has('1,4')).toBe(false);
});

test('clicking furniture does not send the worker', async ({ page }) => {
  await startGame(page, '?dev&speed=4');
  await clickTile(page, { col: 1, row: 4 }); // a chair
  await page.waitForTimeout(200);
  expect((await worker(page)).path).toEqual([]);
});

test('furniture cannot be dropped on the worker', async ({ page }) => {
  await startGame(page);
  await enterEditMode(page);
  await dragBetweenTiles(page, { col: 3, row: 0 }, { col: 2, row: 2 });
  expect((await itemOfKind(page, 'counter')).tile).toEqual({ col: 3, row: 0 });
});

test('hiring adds a worker at the door, and the next one costs more', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  const hire = page.getByRole('button', { name: /^Hire/ });
  const openShop = () => page.getByRole('button', { name: 'Shop' }).click();
  await openShop();
  await expect(hire).toContainText('Unlocks at level 2');
  await expect(hire).toBeDisabled();
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect.poll(() => page.evaluate(() => window.__session!.state.level)).toBe(2);
  await openShop();
  await expect(hire).toContainText('Hire worker — 50 coins');
  await page.screenshot({ path: 'test-results/shop-hire.png' });

  await hire.click();
  expect(await workers(page)).toHaveLength(2);
  expect(await coins(page)).toBe(50);
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect.poll(() => page.evaluate(() => window.__session!.state.level)).toBe(3);
  await openShop();
  await expect(hire).toContainText('Hire worker — 150 coins');
  await expect(hire).toBeDisabled(); // only 50 coins left

  // With every place taken there is no one more to hire.
  await page.evaluate(() => {
    const { workers } = window.__session!.state;
    while (workers.length < 4) workers.push({ ...workers[0]!, id: workers.length + 1 });
  });
  await openShop();
  await expect(hire).toContainText('Staff full');
  await expect(hire).toBeDisabled();
  expect(errors).toEqual([]);
});
