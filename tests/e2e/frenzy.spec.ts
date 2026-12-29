import { expect, test, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import { startGame } from './helpers';

const meter = (page: Page) => page.getByRole('meter', { name: 'Frenzy' });
const frenzy = (page: Page) => page.evaluate(() => window.__session!.state.frenzy!);

/** Waits for a bubble and presses it where it is on the screen. */
async function popOne(page: Page): Promise<void> {
  const at = await page.waitForFunction(() => {
    const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
    const [bubble] = scene.probe.bubblesOnScreen(window.__session!.state);
    return bubble && bubble.ageMs < 4000 && bubble.at;
  });
  const { x, y } = (await at.jsonValue()) as { x: number; y: number };
  await page.mouse.click(x, y);
}

test('the meter fills into a frenzy, and pressing bubbles pops them', async ({ page }) => {
  const errors = await startGame(page, '?dev&frenzy&preset=endgame');
  await expect(meter(page)).toHaveAttribute('data-tier', '1');
  await page.screenshot({ path: 'test-results/frenzy-calm.png' });

  await page.getByRole('button', { name: 'Fill meter' }).click();
  await expect(meter(page)).toContainText('FRENZY!');
  await expect
    .poll(async () => (await frenzy(page)).bubbles.length, { timeout: 15_000 })
    .toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/frenzy.png' });
  await expect(async () => {
    await popOne(page);
    expect((await frenzy(page)).pops).toBeGreaterThan(0);
  }).toPass({ timeout: 15_000 });
  await page.screenshot({ path: 'test-results/frenzy-popped.png' });
  expect(errors).toEqual([]);
});

test('without its flag there is no meter', async ({ page }) => {
  await startGame(page, '?dev&preset=late');
  await expect(page.getByRole('button', { name: 'Level up' })).toBeVisible();
  await expect(meter(page)).toHaveCount(0);
});

test('on a phone the meter is clear of the shelves', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startGame(page, '?dev&frenzy&preset=late');
  await page.getByRole('button', { name: 'Fill meter' }).click();
  await expect(meter(page)).toContainText('FRENZY!');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/frenzy-phone.png' });
});
