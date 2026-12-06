import { expect, test, type Page } from '@playwright/test';
import { startGame, waitForScene } from './helpers';

const simTime = (page: Page): Promise<number> =>
  page.evaluate(() => window.__session!.state.simTimeMs);

test('game boots without errors and sim time advances', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await page.waitForFunction(() => window.__session!.state.simTimeMs >= 500);
  expect(errors).toEqual([]);
});

test('?speed runs the clock faster', async ({ page }) => {
  await startGame(page, '?speed=20');
  const before = await simTime(page);
  await page.waitForTimeout(500);
  const elapsed = (await simTime(page)) - before;
  // 500 ms real at 20x is ~10 s sim; allow generous slack for frame timing.
  expect(elapsed).toBeGreaterThan(5000);
});

test('progress survives a reload', async ({ page }) => {
  await startGame(page, '');
  await page.evaluate(() => {
    window.__session!.state.coins = 4321;
    window.__session!.save(Date.now());
  });
  await page.reload();
  await waitForScene(page);
  expect(await page.evaluate(() => window.__session!.state.coins)).toBe(4321);
});
