import { expect, test, type Page } from '@playwright/test';
import { clickTile, customers, itemOfKind, noArrivals, startGame, stockCounter } from './helpers';

const counterPanel = (page: Page) => page.getByRole('dialog', { name: 'Counter' });

/** A new game with no zombies coming, 3 servings of Brain Burger on the counter, and its tile. */
/** A game with `servings` of Brain Burger on the counter; zombies come only with `arrivals`. */
async function stockedCounter(page: Page, servings = 3, arrivals = false) {
  const errors = await startGame(page, '?dev');
  if (!arrivals) await noArrivals(page);
  await stockCounter(page, servings);
  const counter = await itemOfKind(page, 'counter');
  return { errors, counter };
}

const counterDish = async (page: Page) => (await itemOfKind(page, 'counter')).dish;

test('tapping a counter with food offers Throw out, which asks first and empties it', async ({
  page,
}) => {
  const { errors, counter } = await stockedCounter(page);
  await clickTile(page, counter.tile);
  const panel = counterPanel(page);
  await expect(panel).toContainText('Brain Burger');
  await expect(panel).toContainText('3 servings');
  await page.screenshot({ path: 'test-results/v3-throw-out-panel.png' });

  await panel.getByRole('button', { name: 'Throw out' }).click();
  await expect(panel).toContainText('Throw out 3 servings of Brain Burger?');
  await page.screenshot({ path: 'test-results/v3-throw-out-confirm.png' });
  await panel.getByRole('button', { name: 'Yes' }).click();

  await expect(panel).toBeHidden();
  expect(await counterDish(page)).toBeUndefined();
  // An empty counter opens nothing.
  await clickTile(page, counter.tile);
  await expect(panel).toBeHidden();
  expect(errors).toEqual([]);
});

test('No and Close leave the food on the counter', async ({ page }) => {
  const { errors, counter } = await stockedCounter(page);
  await clickTile(page, counter.tile);
  const panel = counterPanel(page);
  await panel.getByRole('button', { name: 'Throw out' }).click();
  await panel.getByRole('button', { name: 'No' }).click();
  await expect(panel.getByRole('button', { name: 'Throw out' })).toBeVisible();
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toBeHidden();
  expect(await counterDish(page)).toEqual({ recipeId: 'brainBurger', servings: 3 });
  expect(errors).toEqual([]);
});

test('a counter whose servings are all ordered cannot be thrown out', async ({ page }) => {
  const { errors, counter } = await stockedCounter(page, 1, true);
  // A zombie comes in for the one serving; it is ordered until it is served.
  await expect.poll(async () => (await customers(page)).length, { timeout: 20_000 }).toBe(1);
  await clickTile(page, counter.tile);
  const panel = counterPanel(page);
  await expect(panel).toContainText('1 ordered');
  await expect(panel).toContainText('Ordered servings stay until they are served');
  const throwOut = panel.getByRole('button', { name: /Throw out/ });
  await expect(throwOut).toBeDisabled();
  await expect(throwOut).toContainText('Every serving is ordered');
  await page.screenshot({ path: 'test-results/v3-throw-out-ordered.png' });
  expect(errors).toEqual([]);
});
