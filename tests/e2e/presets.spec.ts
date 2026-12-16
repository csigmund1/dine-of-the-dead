import { expect, test, type Page } from '@playwright/test';
import { STAGE_IDS } from '../../src/sim/presets';
import { coins, customers, startGame, waitForScene } from './helpers';

const level = (page: Page) => page.evaluate(() => window.__session!.state.level);

for (const preset of STAGE_IDS) {
  test(`the ${preset} preset opens, busy`, async ({ page }) => {
    const errors = await startGame(page, `?dev&preset=${preset}`);
    expect((await customers(page)).length).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `test-results/preset-${preset}.png` });
    expect(errors).toEqual([]);
  });
}

test('presets are picked from a menu, start afresh on reload and leave the own game alone', async ({
  page,
}) => {
  await startGame(page, '?dev&speed=2');
  await page.evaluate(() => (window.__session!.state.coins = 4321));
  await page.getByRole('button', { name: 'Presets' }).click();
  await page.screenshot({ path: 'test-results/presets-menu.png' });
  await page.getByRole('button', { name: /^Late/ }).click();
  await page.waitForURL(/preset=late/);
  await waitForScene(page);
  expect(await level(page)).toBe(10);
  expect(page.url()).toContain('speed=2');

  await page.evaluate(() => {
    window.__session!.state.coins = 1;
    window.__session!.save(Date.now());
  });
  await page.reload();
  await waitForScene(page);
  expect(await coins(page)).toBeGreaterThanOrEqual(8000);

  await page.getByRole('button', { name: 'Preset: Late' }).click();
  await page.getByRole('button', { name: /^My game/ }).click();
  await page.waitForURL((url) => !url.search.includes('preset'));
  await waitForScene(page);
  expect(await level(page)).toBe(1);
  expect(await coins(page)).toBe(4321);
});
