import { expect, test, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import { startGame } from './helpers';

const meter = (page: Page) => page.getByRole('meter', { name: 'Frenzy' });
const frenzy = (page: Page) => page.evaluate(() => window.__session!.state.frenzy);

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
  const errors = await startGame(page, '?dev&preset=endgame');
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

test('a player sees the meter at the top, and it is still there after a reload', async ({
  page,
}) => {
  await startGame(page, '');
  await expect(meter(page)).toHaveAttribute('data-tier', '1');
  // The first tick works out how much it holds.
  await expect.poll(async () => (await frenzy(page)).full).toBeGreaterThan(1);
  await page.evaluate(() => {
    const { frenzy } = window.__session!.state;
    frenzy.meter = frenzy.full * 0.6;
  });
  await expect(meter(page)).toContainText('Tier 2');
  await page.screenshot({ path: 'test-results/frenzy-player.png' });
  await page.reload();
  await expect(meter(page)).toHaveAttribute('data-tier', '2');
});

test('on a phone the meter is clear of the shelves', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startGame(page, '?dev&preset=late');
  await page.getByRole('button', { name: 'Fill meter' }).click();
  await expect(meter(page)).toContainText('FRENZY!');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/frenzy-phone.png' });
});
