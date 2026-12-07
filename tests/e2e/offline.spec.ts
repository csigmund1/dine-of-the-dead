import { expect, test, type Page } from '@playwright/test';
import { coins, startGame, waitForScene } from './helpers';

const HOUR = 3_600_000;

/** Puts servings of Brain Bites on the first counter. */
function stockCounter(page: Page, servings: number): Promise<void> {
  return page.evaluate((n) => {
    const counter = window.__session!.state.items.find((i) => i.kind === 'counter');
    if (counter?.kind === 'counter') counter.dish = { recipeId: 'brainBites', servings: n };
  }, servings);
}

test('coming back after 8 hours: the food was sold, and a summary says so', async ({ page }) => {
  await startGame(page, '');
  const before = await coins(page);
  // A save made 8 hours ago, put back in place just before the page loads again (the page saves
  // itself on the way out, with the time it left). The food goes on the counter in the same
  // frame, so no zombie has come in for it yet.
  const save = await page.evaluate((hour) => {
    const counter = window.__session!.state.items.find((i) => i.kind === 'counter');
    if (counter?.kind === 'counter') counter.dish = { recipeId: 'brainBites', servings: 150 };
    window.__session!.save(Date.now() - 8 * hour);
    return localStorage.getItem('dine-of-the-dead.save')!;
  }, HOUR);
  await page.addInitScript((data) => localStorage.setItem('dine-of-the-dead.save', data), save);
  await page.reload();
  await waitForScene(page);

  const summary = page.getByRole('dialog', { name: 'Welcome back' });
  await expect(summary).toContainText('You were away 8h.');
  await expect(summary).toContainText('Zombies ate 150 servings and paid 300 coins.');
  await expect(summary).toContainText('+150 XP');
  await expect(summary).toContainText('The counters are empty: cook something to open again.');
  await expect(page.getByRole('status').first()).toContainText('Level'); // level-ups on the way
  expect(await coins(page)).toBe(before + 300);
  await page.screenshot({ path: 'test-results/offline-welcome-back.png' });

  await summary.getByRole('button', { name: 'Close' }).click();
  await expect(summary).toBeHidden();
});

test('a tab left in the background catches up when it comes back', async ({ page }) => {
  await page.clock.install();
  const errors = await startGame(page, '');
  await stockCounter(page, 20);
  const simBefore = await page.evaluate(() => window.__session!.state.simTimeMs);

  // The page draws no frames for 3 hours, then carries on.
  await page.clock.fastForward(3 * HOUR);

  const summary = page.getByRole('dialog', { name: 'Welcome back' });
  await expect(summary).toContainText('You were away 3h');
  await expect(summary).toContainText('Zombies ate 20 servings');
  const simAfter = await page.evaluate(() => window.__session!.state.simTimeMs);
  expect(simAfter - simBefore).toBeGreaterThanOrEqual(3 * HOUR);
  expect(errors).toEqual([]);
});
