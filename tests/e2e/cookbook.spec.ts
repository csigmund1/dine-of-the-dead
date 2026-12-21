import { expect, test } from '@playwright/test';
import { coins, itemOfKind, startGame } from './helpers';

test('the cookbook shelf opens a book, cooks from it, and sells the next book', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev');
  await page.getByRole('button', { name: 'Cookbook' }).click();
  const book = page.getByRole('dialog', { name: 'Cookbook' });

  // The shelf: six cookbooks and the Necronomicuisine, the Grill owned, the rest waiting for their level.
  // It takes 80% of the screen each way.
  const box = (await book.boundingBox())!;
  const screen = page.viewportSize()!;
  expect(box.width / screen.width).toBeCloseTo(0.8, 1);
  expect(box.height / screen.height).toBeCloseTo(0.8, 1);
  const covers = book.locator('.book-cover');
  await expect(covers).toHaveCount(7);
  await expect(book).toContainText('Choose a cookbook');
  await expect(book).toContainText('Dishes learned: 1');
  await expect(covers.nth(0)).toContainText('The Graveyard Grill');
  await expect(covers.nth(0)).toContainText('9%');
  await expect(covers.nth(1)).toContainText('Level 2');
  // Each cover is the book's own art, loaded.
  await expect
    .poll(() =>
      covers
        .locator('img')
        .evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).naturalWidth === 128)),
    )
    .toBe(true);
  await page.screenshot({ path: 'test-results/cookbook-shelf.png' });
  // One row of covers, each as tall as the shelf.
  const shelf = (await book.locator('.cookbook-shelf-window').boundingBox())!;
  const first = (await covers.nth(0).boundingBox())!;
  expect(first.height).toBeCloseTo(shelf.height, 0);
  expect(first.width).toBeCloseTo(first.height, 0);
  expect((await covers.nth(5).boundingBox())!.y).toBeCloseTo(first.y, 0);

  // Inside the Grill: a two-page spread of four recipes, only the first known.
  await covers.nth(0).getByRole('button', { name: 'Open' }).click();
  const recipes = book.locator('.cookbook-recipe');
  await expect(book.locator('.cookbook-plaque')).toHaveText('The Graveyard Grill');
  await expect(book).toContainText('Page 1 of 3');
  await expect(recipes).toHaveCount(4);
  await expect(recipes.nth(0)).toContainText('Brain Burger');
  await expect(recipes.nth(0)).toContainText('Servings 8');
  await expect(recipes.nth(0)).toContainText('Earns 16 coins and 1 XP');
  await expect(recipes.nth(1)).toContainText('???');
  await expect(recipes.nth(1)).not.toContainText('Finger Fries'); // locked names stay hidden
  await expect(recipes.nth(1)).toContainText('Recipe Lv 2');
  await expect(recipes.nth(0).locator('img')).toHaveJSProperty('complete', true);
  await page.screenshot({ path: 'test-results/cookbook-book.png' });
  await book.getByRole('button', { name: 'Next page' }).click();
  await expect(book).toContainText('Page 2 of 3');
  await book.getByRole('button', { name: 'Previous page' }).click();

  // Cook straight from the book: it goes on the free stove and the book closes.
  const before = await coins(page);
  await recipes.nth(0).getByRole('button', { name: /Cook/ }).click();
  await expect(book).toBeHidden();
  expect(await coins(page)).toBe(before - 10);
  expect((await itemOfKind(page, 'stove')).job?.recipeId).toBe('brainBurger');

  // Level 2 puts Dead of Morning on sale; buying it opens it on the shelf.
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(page.getByRole('status')).toContainText('New cookbook for sale: Dead of Morning');
  await page.getByRole('button', { name: '+100 coins' }).click();
  await page.getByRole('button', { name: 'Cookbook' }).click();
  await page.screenshot({ path: 'test-results/cookbook-for-sale.png' });
  await covers
    .nth(1)
    .getByRole('button', { name: /Buy · 150 coins/ })
    .click();
  await expect(covers.nth(1).getByRole('button', { name: 'Open' })).toBeVisible();
  await covers.nth(1).getByRole('button', { name: 'Open' }).click();
  await expect(recipes.nth(0)).toContainText('Brain Jelly Toast');
  await book.getByRole('button', { name: '◀ Back' }).click();
  await expect(book).toContainText('Choose a cookbook');
  await page.screenshot({ path: 'test-results/cookbook-bought.png' });
  expect(errors).toEqual([]);
});

test('the shelf arrows slide the covers one book at a time, and stop at either end', async ({
  page,
}) => {
  await startGame(page, '?dev');
  await page.getByRole('button', { name: 'Cookbook' }).click();
  const book = page.getByRole('dialog', { name: 'Cookbook' });
  const covers = book.locator('.book-cover');
  const prev = book.getByRole('button', { name: 'Previous book' });
  const next = book.getByRole('button', { name: 'Next book' });
  const x = async (i: number) => (await covers.nth(i).boundingBox())!.x;
  await expect(prev).toBeDisabled();
  await expect(next).toBeEnabled();

  const start = await x(0);
  const step = (await x(1)) - start;
  await next.click();
  await expect.poll(() => x(1)).toBeCloseTo(start, 0); // the second book is now first
  await expect(prev).toBeEnabled();
  await page.screenshot({ path: 'test-results/cookbook-shelf-slid.png' });

  // To the end: the last book in view, and no further.
  while (await next.isEnabled()) await next.click();
  const window = (await book.locator('.cookbook-shelf-window').boundingBox())!;
  await expect
    .poll(async () => (await x(5)) + step)
    .toBeLessThanOrEqual(window.x + window.width + step / 2);
  await expect(prev).toBeEnabled();

  // Back to the start.
  while (await prev.isEnabled()) await prev.click();
  await expect.poll(() => x(0)).toBeCloseTo(start, 0);
});
