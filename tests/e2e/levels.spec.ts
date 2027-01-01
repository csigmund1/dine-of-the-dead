import { expect, test } from '@playwright/test';
import {
  clickTile,
  cookbook,
  cookbookRecipe,
  itemOfKind,
  jar,
  openBook,
  startGame,
  stockCounter,
} from './helpers';

test('levelling up shows a banner, and grants brains', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await expect(jar(page)).toHaveAccessibleName('Level 1, 0 of 40 XP');
  const brains = page.getByRole('button', { name: /^Brains/ });
  await expect(brains).toHaveAccessibleName('Brains, 0 points to spend');

  await page.getByRole('button', { name: 'Level up' }).click();
  const banner = page.getByRole('status');
  await expect(banner).toContainText('Level 2!');
  await expect(banner).toContainText('You can hire another worker');
  await expect(jar(page)).toHaveAccessibleName('Level 2, 0 of 160 XP');
  await expect(brains).toHaveAccessibleName('Brains, 3 points to spend');
  await page.screenshot({ path: 'test-results/level-up.png' });

  await expect(banner).toBeHidden({ timeout: 6000 }); // it goes away by itself
  expect(errors).toEqual([]);
});

test('finishing a challenge teaches its recipe, and says so', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=4');
  await stockCounter(page, 1);
  await page.evaluate(() => {
    window.__session!.state.challenges.fingerFries = 24; // of 25 Brain Burgers
  });
  await expect(page.getByText('New recipe: Finger Fries')).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: 'test-results/challenge-done.png' });

  await clickTile(page, (await itemOfKind(page, 'stove')).tile);
  await openBook(page);
  await expect(
    cookbookRecipe(page, 'Finger Fries').getByRole('button', { name: /^Cook/ }),
  ).toBeEnabled();
  await expect(cookbook(page)).toContainText('???. Serve 40 Finger Fries. 0 of 40');
  await page.screenshot({ path: 'test-results/challenge-book.png' });
  expect(errors).toEqual([]);
});

test('a dish served often enough earns a chef hat, shown in the cookbook', async ({ page }) => {
  const errors = await startGame(page, '?dev&preset=late');
  await page.evaluate(() => {
    const { dishesServed } = window.__session!.state.stats;
    dishesServed.brainBurger = 240;
    dishesServed.wormHotdog = 100_000;
  });
  await expect(page.getByText('Chef hat for Brain Burger: bigger pots')).toBeVisible();
  await expect(page.getByText('2nd chef hat for Worm Hotdog: its fans come more')).toBeVisible();
  await page.screenshot({ path: 'test-results/hat-notices.png' });
  await page.getByRole('button', { name: 'Cookbook' }).click();
  await openBook(page);
  await expect(cookbookRecipe(page, 'Brain Burger')).toContainText('1 chef hat. 240/720 served');
  await expect(cookbookRecipe(page, 'Worm Hotdog')).toContainText('3 chef hats. 100000 served');
  await page.screenshot({ path: 'test-results/hat-book.png' });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/hat-book-phone.png' });
  expect(errors).toEqual([]);
});

test('the cheats are only there in dev mode', async ({ page }) => {
  await startGame(page, '');
  await expect(jar(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Level up' })).toHaveCount(0);
});
