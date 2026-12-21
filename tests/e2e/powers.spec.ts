import { expect, test, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import { createCustomer } from '../../src/sim/customers';
import type { NodeId } from '../../src/sim/skillNodes';
import { items, noArrivals, shotAround, startGame, stockCounter, workers } from './helpers';

const own = (page: Page, ids: NodeId[]) =>
  page.evaluate((nodes) => {
    window.__session!.state.ownedNodes = nodes;
  }, ids);

/** On a busy machine the game can run at under half speed, so carrying gets time to spare. */
const CARRYING = { timeout: 15_000, intervals: [50] };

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
  // A zombie seated on every chair (ids are given in the page).
  const seated = (await items(page))
    .filter((item) => item.kind === 'chair')
    .map((chair) => ({
      ...createCustomer({ id: 0, chairId: chair.id, order: 'brainBurger', pos: chair.tile }),
      facing: chair.facing,
      stage: 'waiting' as const,
    }));
  await page.evaluate((zombies) => {
    const { state } = window.__session!;
    for (const z of zombies) state.customers.push({ ...z, id: state.nextCustomerId++ });
  }, seated);
  await expect.poll(() => carriedParts(page), CARRYING).toBe(2);
  await shotOfWorker(page, 'test-results/two-hands.png');
  await expect.poll(() => carriedParts(page), CARRYING).toBe(1);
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
  await expect.poll(() => carriedParts(page), CARRYING).toBe(2);
  await shotOfWorker(page, 'test-results/stacked-plates.png');
  await expect.poll(() => carriedParts(page), CARRYING).toBe(0);
  expect(errors).toEqual([]);
});

test('the dinner bell appears with its node, rings, and then has to wait', async ({ page }) => {
  const errors = await startGame(page);
  const bell = page.getByRole('button', { name: /dinner (bell|rush)/i });
  await expect(bell).toBeHidden();
  await own(page, ['street-big']);
  await stockCounter(page, 8);
  await expect(bell).toHaveText('Ring the dinner bell');
  await bell.click();
  await expect(bell).toContainText('Dinner rush!');
  await expect(bell).toBeDisabled();
  await page.screenshot({ path: 'test-results/dinner-bell.png' });

  // Past the rush, the button counts down to the next ring.
  await page.evaluate(() => {
    const { state } = window.__session!;
    state.bellRungMs = state.simTimeMs - 60_000;
  });
  await expect(bell).toHaveText(/Dinner bell in (9m|8m \d+s)/);
  await page.evaluate(() => (window.__session!.state.bellRungMs = null));
  await expect(bell).toBeEnabled();

  await page.getByRole('button', { name: /^Brains/ }).click();
  await page.screenshot({ path: 'test-results/brain-bell.png' });
  expect(errors).toEqual([]);
});
