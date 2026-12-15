import { expect, test } from '@playwright/test';
import { DOOR_TILE, nearestTile, neighbor, sameTile, type Tile } from '../../src/sim/grid';
import { isSidewalk, OUTSIDE_DOOR } from '../../src/sim/street';
import {
  coins,
  cookAt,
  customerLook,
  customers,
  items,
  shotAround,
  startGame,
  stockCounter,
} from './helpers';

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
  // An idle worker clears a plate within a second of sim time: slow down and watch every frame.
  await page.evaluate(() => (window.__session!.clock.timeScale = 2));
  const platesLeft = page.waitForFunction(() =>
    window.__session!.state.items.some((i) => i.kind === 'table' && i.dirtyPlates > 0),
  );
  // Paid: back above what was spent on the dish.
  await expect.poll(() => coins(page), { timeout: 15_000 }).toBeGreaterThan(90);
  await expect(page.getByTestId('stats')).toHaveText(/Coins 9[2-9]|Coins 1\d\d/);
  await platesLeft;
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

test('a zombie turns up at an end of the street and walks along the sidewalk in through the door', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4');
  await page.evaluate(() => (window.__session!.state.workers = [])); // it stays seated
  await stockCounter(page, 1);

  await expect.poll(async () => (await customers(page)).length).toBe(1);
  const [arriving] = await customers(page);
  // It starts at a street end (unit-tested); by the first look it may have taken a step.
  expect(isSidewalk(nearestTile(arriving!.pos))).toBe(true);

  // Note where it is, every frame, until it sits down.
  const walked = page.evaluate(
    () =>
      new Promise<Tile[]>((resolve) => {
        const seen: Tile[] = [];
        const zombie = window.__session!.state.customers[0]!;
        const look = () => {
          seen.push({ ...zombie.pos });
          if (zombie.stage === 'arriving') requestAnimationFrame(look);
          else resolve(seen);
        };
        look();
      }),
  );
  await expect
    .poll(
      async () => {
        const [zombie] = await customers(page);
        return sameTile(nearestTile(zombie!.pos), OUTSIDE_DOOR);
      },
      { timeout: 20_000, intervals: [50] },
    )
    .toBe(true);
  expect((await customerLook(page))?.anim).toMatch(/:walk-(se|ne)$/);
  await shotAround(page, OUTSIDE_DOOR, 'test-results/zombie-sidewalk.png');
  const seen = (await walked)
    .map(nearestTile)
    .filter((tile, i, all) => i === 0 || !sameTile(tile, all[i - 1]!));
  expect((await customers(page))[0]!.stage).toBe('waiting');
  const door = seen.findIndex((t) => sameTile(t, DOOR_TILE));
  expect(seen.slice(0, door).every(isSidewalk)).toBe(true);
  expect(seen[door - 1]).toEqual(OUTSIDE_DOOR);
  expect(errors).toEqual([]);
});
