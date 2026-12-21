import { expect, test, type Page } from '@playwright/test';
import {
  customerLook,
  customerSprites,
  customers,
  items,
  orderBubble,
  shotAround,
  startGame,
  stockCounter,
} from './helpers';
import { SECRET_DISH_IDS } from '../../src/sim/secretDishes';

/** Levels up to level 4, where the Wandering Chef's first secret dish unlocks. */
async function toLevel4(page: Page): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Level up' }).click();
  }
  await expect.poll(() => page.evaluate(() => window.__session!.state.level)).toBe(4);
}

/** The first counter's dish, as the sim holds it (undefined when empty). */
const counterDish = (page: Page) =>
  page.evaluate(
    () =>
      window.__session!.state.items.find((i) => i.kind === 'counter')!.dish as
        { recipeId: string; servings: number } | undefined,
  );

test('a Wandering Chef waits for a counter, and its secret pot goes on it when one frees up', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4&vip=wandering-chef');
  await page.evaluate(() => {
    window.__session!.state.workers = []; // nothing serves: the counter stays as it is
  });
  await toLevel4(page);
  await stockCounter(page, 8); // the only counter is taken, so the pot has nowhere to go

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 30_000 })
    .toBe('waiting');
  const [chef] = await customers(page);
  expect(chef!.pot).not.toBeNull();
  await expect.poll(async () => (await counterDish(page))?.recipeId).toBe('brainBurger');

  // The food on the counter is used up: the Chef's pot goes on it, and the dish is found.
  await page.evaluate(() => {
    delete window.__session!.state.items.find((i) => i.kind === 'counter')!.dish;
  });
  await expect.poll(async () => (await customers(page))[0]?.pot).toBeNull();
  const pot = await counterDish(page);
  expect(SECRET_DISH_IDS).toContain(pot!.recipeId);
  expect(pot!.recipeId).toBe('brainWellington'); // the only secret dish unlocked at level 4
  expect(pot!.servings).toBeGreaterThanOrEqual(10);
  expect(pot!.servings).toBeLessThanOrEqual(80);
  expect(await page.evaluate(() => window.__session!.state.discoveredDishes)).toEqual([
    'brainWellington',
  ]);
  expect(errors).toEqual([]);
});

test('a Chef holding its pot shows it in a bubble; a tap sends it away, pot and all', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4&vip=wandering-chef');
  await page.evaluate(() => {
    window.__session!.state.workers = [];
  });
  await toLevel4(page);
  await stockCounter(page, 8);

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 30_000 })
    .toBe('waiting');
  const [chef] = await customers(page);
  expect(chef!.pot).not.toBeNull();
  // The bubble over the Chef shows its pot, which has no art yet: the bowl.
  await expect.poll(async () => (await orderBubble(page, chef!.id))?.dish.texture).toBe('ph-bowl');
  const chair = (await items(page)).find((i) => i.id === chef!.chairId)!;
  await shotAround(page, chair.tile, 'test-results/wandering-chef-pot-bubble.png', 380);

  // Tap the Chef: it leaves, its pot goes with it, and the counter keeps its own food.
  const look = (await customerLook(page))!;
  await page.locator('#game canvas').click({
    position: { x: look.top.x, y: (look.top.y + look.bottom.y) / 2 },
  });
  await expect.poll(async () => (await customers(page))[0]?.stage).toBe('leaving');
  expect((await counterDish(page))?.recipeId).toBe('brainBurger');
  expect(errors).toEqual([]);
});

test('the Wandering Chef is drawn in its own look, sitting and eating', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=4&vip=wandering-chef');
  await page.evaluate(() => {
    window.__session!.state.workers = [];
  });
  await toLevel4(page);
  await stockCounter(page, 8);

  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 30_000 })
    .toBe('waiting');
  for (const { kind, sprite } of await customerSprites(page)) {
    expect({ kind, sprite }).toEqual({ kind: 'wandering-chef', sprite: 'zombie-wandering-chef' });
  }
  await expect
    .poll(async () => (await customerLook(page))?.anim)
    .toMatch(/^zombie-wandering-chef:sit-/);
  const [chef] = await customers(page);
  const chair = (await items(page)).find((i) => i.id === chef!.chairId)!;
  await shotAround(page, chair.tile, 'test-results/wandering-chef-seated.png', 380);
  expect(errors).toEqual([]);
});
