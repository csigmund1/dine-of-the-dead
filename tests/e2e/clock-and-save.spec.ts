import { expect, test, type Page } from '@playwright/test';

async function startGame(page: Page, query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`/${query}`);
  await expect(page.locator('#game canvas')).toBeVisible();
  await page.waitForFunction(() => window.__game?.scene.isActive('Restaurant'));
  return errors;
}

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
  await startGame(page);
  await page.evaluate(() => {
    window.__session!.state.coins = 4321;
    window.__session!.save(Date.now());
  });
  await page.reload();
  await page.waitForFunction(() => window.__game?.scene.isActive('Restaurant'));
  expect(await page.evaluate(() => window.__session!.state.coins)).toBe(4321);
});
