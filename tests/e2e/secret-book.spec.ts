import { expect, test } from '@playwright/test';
import { cookbook, findSecretDish, openBook, startGame } from './helpers';

test('the Necronomicuisine appears once a dish is found, and none of its dishes can be cooked', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev');
  const book = cookbook(page);
  await page.getByRole('button', { name: 'Cookbook' }).click();
  await expect(book.getByRole('button', { name: 'Cook from The Graveyard Grill' })).toBeVisible();
  await expect(book.getByRole('button', { name: /Necronomicuisine/ })).toHaveCount(0); // a secret

  await findSecretDish(page, 'brainWellington');
  await book.getByRole('button', { name: 'Take out Necronomicuisine' }).click();
  await expect(book.getByRole('button', { name: 'Cook from Necronomicuisine' })).toBeVisible();
  await expect(book).toContainText('Secret dishes. 1 of 10 found');
  await page.screenshot({ path: 'test-results/necronomicuisine-shelf.png' });

  // Inside: three pages of dishes; the found one shows its name and price, the rest ???.
  await openBook(page, 'Necronomicuisine');
  await expect(book).toContainText('Page 1 of 3');
  const dishes = book.locator('.cookbook-recipe');
  await expect(dishes).toHaveCount(4);
  await expect(dishes.nth(0)).toContainText('Brain Wellington');
  await expect(dishes.nth(0)).toContainText('15 coins a serving');
  await expect(dishes.nth(1)).toContainText('???');
  await expect(book).not.toContainText('Coq au Vein'); // locked names stay hidden
  await expect(dishes.nth(1)).toContainText('Recipe at level 6');
  // Never cookable: no Cook button in the secret book, found or not.
  await expect(book.getByRole('button', { name: /Cook/ })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/necronomicuisine-book.png' });

  await book.getByRole('button', { name: 'Next page' }).click();
  await expect(book).toContainText('Page 2 of 3');
  await expect(dishes.nth(0)).toContainText('???');
  expect(errors).toEqual([]);
});
