import { expect, test } from '@playwright/test';
import { coins, startGame } from './helpers';

const SAVE = 'dine-of-the-dead.save';
const HOURS_8 = 8 * 3_600_000;

test('after hours away, dishes have cooked and sold, and a panel says so', async ({ page }) => {
  await startGame(page, '?dev');
  await page.evaluate(() => {
    const { state } = window.__session!;
    state.customers = [];
    state.nextArrivalMs = Number.MAX_SAFE_INTEGER;
    state.items.find((i) => i.kind === 'stove')!.job = {
      recipeId: 'fingerFries',
      servings: 20,
      remainingMs: 3_600_000,
      totalMs: 3_600_000,
    };
    window.__session!.save(Date.now());
  });
  const before = await coins(page);
  // The save as it would be had the game been closed 8 hours ago.
  await page.addInitScript(
    ([key, ms]) => {
      const save = JSON.parse(localStorage.getItem(key)!) as { savedAtMs: number };
      localStorage.setItem(key, JSON.stringify({ ...save, savedAtMs: save.savedAtMs - ms }));
    },
    [SAVE, HOURS_8] as const,
  );
  await page.reload();
  const panel = page.getByRole('dialog', { name: 'While you were away' });
  await expect(panel).toContainText('You were gone for 8h.');
  await expect(panel).toContainText('Finger Fries finished cooking.');
  await expect(panel).toContainText('20 zombies ate and paid 60 coins.');
  expect(await coins(page)).toBe(before + 60);
  await page.screenshot({ path: 'test-results/away.png' });
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toHaveCount(0);
});

test('a tab that stood still catches up when it is looked at again', async ({ page }) => {
  await startGame(page, '?dev&preset=late');
  await page.evaluate((ms) => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + ms;
  }, HOURS_8);
  await expect(page.getByRole('dialog', { name: 'While you were away' })).toContainText(
    'zombies ate',
  );
});
