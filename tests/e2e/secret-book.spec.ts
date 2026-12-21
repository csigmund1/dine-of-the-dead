import { expect, test } from '@playwright/test';
import { findSecretDish, startGame } from './helpers';

test('the Necronomicuisine shows its ten dishes as ??? until the Chef brings them, and none can be cooked', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev');
  await findSecretDish(page, 'brainWellington');
  await page.getByRole('button', { name: 'Cookbook' }).click();
  const book = page.getByRole('dialog', { name: 'Cookbook' });

  // The seventh cover: never for sale, and showing how many dishes are found.
  const covers = book.locator('.book-cover');
  await expect(covers).toHaveCount(7);
  await expect(covers.nth(6)).toContainText('Necronomicuisine');
  await expect(covers.nth(6)).toContainText('Found: 1/10');
  await expect(covers.nth(6).getByRole('button', { name: /Buy/ })).toHaveCount(0);
  // The seventh cover is past the end of the shelf window: slide it there first.
  const next = book.getByRole('button', { name: 'Next book' });
  while (await next.isEnabled()) await next.click();
  await expect(covers.nth(6)).toBeInViewport({ ratio: 1 }); // after the slide's transition
  await page.screenshot({ path: 'test-results/necronomicuisine-shelf.png' });

  // Inside: three pages of four dishes; the found one shows its name and price, the rest ???.
  await covers.nth(6).getByRole('button', { name: 'Open Necronomicuisine' }).click();
  await expect(book.locator('.cookbook-plaque')).toHaveText('Necronomicuisine');
  await expect(book).toContainText('Dishes found: 1/10');
  await expect(book).toContainText('Page 1 of 3');
  const dishes = book.locator('.cookbook-recipe');
  await expect(dishes).toHaveCount(4);
  await expect(dishes.nth(0)).toContainText('Brain Wellington');
  await expect(dishes.nth(0)).toContainText('Price 15 coins per serving');
  await expect(dishes.nth(1)).toContainText('???');
  await expect(dishes.nth(1)).not.toContainText('Coq au Vein'); // locked names stay hidden
  await expect(dishes.nth(1)).toContainText('Recipe Lv 6');
  // Never cookable: no Cook button in the secret book, found or not.
  await expect(book.getByRole('button', { name: /Cook/ })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/necronomicuisine-book.png' });

  await book.getByRole('button', { name: 'Next page' }).click();
  await expect(book).toContainText('Page 2 of 3');
  await expect(book.locator('.cookbook-recipe').nth(0)).toContainText('???');
  expect(errors).toEqual([]);
});
