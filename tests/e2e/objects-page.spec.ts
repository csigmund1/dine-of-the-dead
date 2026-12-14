import { expect, test } from '@playwright/test';
import { BOOK_IDS, BOOKS } from '../../src/sim/books';
import type { ObjectsIndex } from '../../src/preview/objectsIndex';

test('the objects page shows the plates, then every dish under its cookbook', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/objects');
  const index = (await (
    await page.request.get('/assets/objects/index.json')
  ).json()) as ObjectsIndex;
  await expect(page.locator('#status')).toHaveText(
    `${index.plates.length} plates, ${index.dishes.length} dishes in ${BOOK_IDS.length} cookbooks`,
  );
  const plates = page.locator('section').first();
  await expect(plates.locator('h2')).toHaveText('Plates');
  await expect(plates.locator('.plate')).toHaveCount(index.plates.length);
  await expect(plates.locator('img')).toHaveCount(index.plates.length);
  await expect(page.locator('.dish')).toHaveCount(index.dishes.length);
  // Each dish: in the cookbook, and served on its plate.
  await expect(page.locator('.dish').first().locator('img')).toHaveCount(2);
  await expect(page.locator('section')).toHaveCount(1 + BOOK_IDS.length);
  const grill = page.locator('section').nth(1);
  await expect(grill.locator('h2')).toContainText(BOOKS.graveyardGrill.name);
  // Each book's section starts with its cover.
  await expect(page.locator('.cover')).toHaveCount(BOOK_IDS.length);
  await expect(grill.locator('.card').first()).toHaveClass(/cover/);
  // The cover is far wider than a dish: it has its own row, above the dishes, not over them.
  const coverBox = (await grill.locator('.cover').boundingBox())!;
  const dishBox = (await grill.locator('.dish').first().boundingBox())!;
  expect(coverBox.y + coverBox.height).toBeLessThanOrEqual(dishBox.y);
  await expect(grill.locator('.dish').first()).toContainText('Brain Burger');
  await expect(grill.locator('.dish').first()).toContainText('Lv 1');
  // Every picture loads.
  await expect
    .poll(() =>
      page
        .locator('img')
        .evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0)),
    )
    .toBe(true);

  await page.getByLabel('search').fill('eyeball');
  await expect(page.locator('.dish:visible')).toHaveCount(
    index.dishes.filter((d) => `${d.name} ${d.description}`.toLowerCase().includes('eyeball'))
      .length,
  );
  await page.getByLabel('search').fill('');
  await page.screenshot({ path: 'test-results/objects-page.png', fullPage: true });
  expect(errors).toEqual([]);
});
