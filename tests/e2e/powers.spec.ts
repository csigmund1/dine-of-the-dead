import { expect, test, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import type { NodeId } from '../../src/sim/skillNodes';
import { noArrivals, shotAround, startGame, stockCounter, workers } from './helpers';

const own = (page: Page, ids: NodeId[]) =>
  page.evaluate((nodes) => {
    window.__session!.state.ownedNodes = nodes;
  }, ids);

/** How many pictures the first worker's load is drawn with. */
const carriedParts = (page: Page) =>
  page.evaluate(() =>
    (window.__game!.scene.getScene('Restaurant') as RestaurantScene).carriedParts(
      window.__session!.state.workers[0]!.id,
    ),
  );

async function shotOfWorker(page: Page, path: string): Promise<void> {
  const { pos } = (await workers(page))[0]!;
  await shotAround(page, { col: Math.round(pos.col), row: Math.round(pos.row) }, path);
}

test('with Two Hands a waiter carries two dishes, one for each zombie', async ({ page }) => {
  const errors = await startGame(page);
  await noArrivals(page);
  await own(page, ['service-big']);
  await stockCounter(page, 8);
  await page.evaluate(() => {
    const { state } = window.__session!;
    for (const item of state.items) {
      if (item.kind !== 'chair') continue;
      state.customers.push({
        id: state.nextCustomerId++,
        pos: { ...item.tile },
        path: [],
        facing: item.facing,
        stage: 'waiting',
        chairId: item.id,
        order: 'brainBurger',
        waitedMs: 0,
        eatingMs: 0,
      });
    }
  });
  await expect.poll(() => carriedParts(page), { intervals: [50] }).toBe(2);
  await shotOfWorker(page, 'test-results/two-hands.png');
  await expect.poll(() => carriedParts(page), { intervals: [50] }).toBe(1);
  await expect
    .poll(() => page.evaluate(() => window.__session!.state.customers.map((c) => c.stage)))
    .toEqual(['eating', 'eating']);
  expect(errors).toEqual([]);
});

test('with Stacked Plates a worker carries a pile from several tables', async ({ page }) => {
  const errors = await startGame(page);
  await noArrivals(page);
  await own(page, ['service-right']);
  await page.evaluate(() => {
    for (const item of window.__session!.state.items)
      if (item.kind === 'table') item.dirtyPlates = 1;
  });
  await expect.poll(() => carriedParts(page), { intervals: [50] }).toBe(2);
  await shotOfWorker(page, 'test-results/stacked-plates.png');
  await expect.poll(() => carriedParts(page)).toBe(0);
  expect(errors).toEqual([]);
});
