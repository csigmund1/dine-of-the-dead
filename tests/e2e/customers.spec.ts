import { expect, test, type Page } from '@playwright/test';
import { coins, customers, items, startGame } from './helpers';

/** Puts `servings` of Brain Bites straight onto the counter. */
function stockCounter(page: Page, servings: number): Promise<void> {
  return page.evaluate((n) => {
    const counter = window.__session!.state.items.find((i) => i.kind === 'counter')!;
    counter.dish = { recipeId: 'brainBites', servings: n };
  }, servings);
}

test('no zombies come while there is no food', async ({ page }) => {
  await startGame(page, '?dev&speed=20');
  await page.waitForTimeout(1000); // 20 s of sim time
  expect(await customers(page)).toEqual([]);
});

test('a zombie comes in for food, sits, runs out of patience and leaves', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=20');
  await stockCounter(page, 1);

  await expect.poll(async () => (await customers(page))[0]?.stage).toBe('waiting');
  const [zombie] = await customers(page);
  const chair = (await items(page)).find((i) => i.id === zombie!.chairId);
  expect(chair?.kind).toBe('chair');
  expect(zombie!.pos).toEqual(chair!.tile);

  // Patience is 60 s: 3 s at 20x. It walks out unpaid.
  await expect
    .poll(async () => (await customers(page)).some((c) => c.id === zombie!.id), {
      timeout: 10_000,
    })
    .toBe(false);
  expect(await coins(page)).toBe(100);
  expect(errors).toEqual([]);
});
