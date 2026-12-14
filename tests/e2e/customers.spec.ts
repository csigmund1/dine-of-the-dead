import { expect, test } from '@playwright/test';
import { neighbor } from '../../src/sim/grid';
import { coins, cookAt, customers, items, shotAround, startGame, stockCounter } from './helpers';

test('no zombies come while there is no food', async ({ page }) => {
  await startGame(page, '?dev&speed=20');
  await page.waitForTimeout(1000); // 20 s of sim time
  expect(await customers(page)).toEqual([]);
});

test('with no one to serve it, a zombie sits, runs out of patience and leaves', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=20');
  await page.evaluate(() => (window.__session!.state.workers = [])); // nobody to serve it
  await stockCounter(page, 1);

  await expect.poll(async () => (await customers(page))[0]?.stage).toBe('waiting');
  await page.screenshot({ path: 'test-results/zombie-waiting.png' });
  const [zombie] = await customers(page);
  const chair = (await items(page)).find((i) => i.id === zombie!.chairId);
  expect(chair?.kind).toBe('chair');
  expect(zombie!.pos).toEqual(chair!.tile);

  // Patience is 60 s: 3 s at 20x. It walks out unpaid.
  await expect
    .poll(async () => (await customers(page)).some((c) => c.id === zombie!.id), {
      timeout: 10_000,
    })
    .toBe(false);
  expect(await coins(page)).toBe(100);
  expect(errors).toEqual([]);
});

test('the full loop: cook, a zombie is served, pays and leaves; its plate is cleared', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=8');
  await cookAt(page, { col: 1, row: 0 }); // the stove
  expect(await coins(page)).toBe(90);

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 15_000 })
    .toBe('eating');
  await page.screenshot({ path: 'test-results/full-loop-eating.png' });
  // Paid: back above what was spent on the dish.
  await expect.poll(() => coins(page), { timeout: 15_000 }).toBeGreaterThan(90);
  await expect(page.getByTestId('stats')).toHaveText(/Coins 9[2-9]|Coins 1\d\d/);
  await expect
    .poll(async () => (await items(page)).some((i) => i.kind === 'table' && i.dirtyPlates > 0), {
      timeout: 10_000,
    })
    .toBe(true);
  await expect
    .poll(async () => (await items(page)).every((i) => i.kind !== 'table' || i.dirtyPlates === 0), {
      timeout: 10_000,
    })
    .toBe(true);
  expect(errors).toEqual([]);
});

test('the waiter puts the food down from beside the table, facing it', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=4');
  await stockCounter(page, 1);
  // Wait for the moment the bowl is set down: the worker serving, handling a drop-off.
  const moment = () =>
    page.evaluate(() => {
      const { workers } = window.__session!.state;
      const worker = workers[0]!;
      const serving = worker.task?.kind === 'serve' && worker.handling?.kind === 'dropoff';
      return serving ? { pos: { ...worker.pos }, facing: worker.facing } : null;
    });
  await expect.poll(moment, { timeout: 20_000, intervals: [20] }).not.toBeNull();
  const { pos, facing } = (await moment())!;
  const [zombie] = await customers(page);
  const chair = (await items(page)).find((i) => i.id === zombie!.chairId)!;
  const table = neighbor(chair.tile, chair.facing); // the table the chair faces
  await shotAround(page, table, 'test-results/serve-at-table.png');
  // Facing the table from the next tile: sharing an edge with it, not a corner.
  expect(neighbor(pos, facing)).toEqual(table);
  expect(pos).not.toEqual(chair.tile);
  expect(errors).toEqual([]);
});
