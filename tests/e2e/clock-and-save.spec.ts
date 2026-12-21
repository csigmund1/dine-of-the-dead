import { expect, test } from '@playwright/test';
import { coins, simTime, startGame, waitForScene } from './helpers';

test('game boots without errors and sim time advances', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await page.waitForFunction(() => window.__session!.state.simTimeMs >= 500);
  expect(errors).toEqual([]);
});

test('?speed runs the clock faster', async ({ page }) => {
  await startGame(page, '?speed=20');
  const before = await simTime(page);
  // 5 s of sim time within 2 s of real time (at 1x it would take 5 s): about 10 s at 20x, with
  // room for a busy machine's slow frames.
  await expect
    .poll(async () => (await simTime(page)) - before, { timeout: 2_000, intervals: [50] })
    .toBeGreaterThan(5000);
});

test('progress survives a reload', async ({ page }) => {
  await startGame(page, '');
  await page.evaluate(() => {
    window.__session!.state.coins = 4321;
    window.__session!.save(Date.now());
  });
  await page.reload();
  await waitForScene(page);
  expect(await coins(page)).toBe(4321);
});
