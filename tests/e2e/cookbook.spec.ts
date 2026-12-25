import { expect, test, type Page } from '@playwright/test';
import { coins, cookbook, itemOfKind, openBook, startGame } from './helpers';

const open = (page: Page) => page.getByRole('button', { name: 'Cookbook' }).click();
const onStand = (page: Page, name: string) =>
  expect(cookbook(page).getByRole('button', { name: `Cook from ${name}` })).toBeVisible();

/** A picture of the bookcase as it is drawn, to compare two moments. */
const drawn = (page: Page) =>
  page.evaluate(() => document.querySelector<HTMLCanvasElement>('.bookcase-canvas')!.toDataURL());

test('a book comes out of the bookcase, opens, and a dish is cooked from it', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await open(page);
  const book = cookbook(page);

  // Only the Grill: books not on sale yet are kept from the player. It comes out by itself.
  await onStand(page, 'The Graveyard Grill');
  await expect(book).toContainText('Choose a cookbook. Level 1. 1 dishes learned');
  await expect(book).toContainText('Burgers and fast food. 1 of 11 learned');
  await expect(book.getByRole('button', { name: /Take out/ })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/cookbook-shelf.png' });

  // Inside: a spread of four dishes, only the first known.
  await openBook(page);
  const recipes = book.locator('.cookbook-recipe');
  await expect(book).toContainText('Page 1 of 3');
  await expect(recipes).toHaveCount(4);
  await expect(recipes.nth(0)).toContainText(
    'Brain Burger. 3s, 8 servings. Earns 16 coins and 1 XP',
  );
  await expect(recipes.nth(1)).toContainText('???');
  await expect(recipes.nth(1)).toContainText('Recipe at level 2');
  await expect(book).not.toContainText('Finger Fries'); // locked names stay hidden
  await page.screenshot({ path: 'test-results/cookbook-book.png' });

  // Pages turn by their arrows and by the keyboard, and stop at either end.
  await expect(book.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await book.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'test-results/cookbook-page-turning.png' });
  await expect(book).toContainText('Page 2 of 3');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(book).toContainText('Page 3 of 3');
  await expect(book.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await page.keyboard.press('ArrowLeft');
  await expect(book).toContainText('Page 2 of 3');
  await book.getByRole('button', { name: 'Previous page' }).click();
  await expect(book).toContainText('Page 1 of 3');

  // Cook straight from the book: it goes on the free stove and the cookbook closes.
  const before = await coins(page);
  await recipes.nth(0).getByRole('button', { name: 'Cook Brain Burger, 10 coins' }).click();
  await expect(book).toBeHidden();
  expect(await coins(page)).toBe(before - 10);
  expect((await itemOfKind(page, 'stove')).job?.recipeId).toBe('brainBurger');
  expect(errors).toEqual([]);
});

test('a new cookbook is bought in its paper, unwrapped and read', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(page.getByRole('status')).toContainText('A parcel has come for you');
  await open(page);
  const book = cookbook(page);
  await onStand(page, 'The Graveyard Grill');

  // Too dear at first. What is said of it does not give away which book it is.
  await book.getByRole('button', { name: 'Take out the parcel' }).click();
  const buy = book.getByRole('button', { name: 'Buy the parcel, 150 coins' });
  await expect(buy).toBeDisabled();
  await expect(book).toContainText('A new cookbook. Not enough coins yet');
  await expect(book).not.toContainText('Dead of Morning');
  await page.getByRole('button', { name: '+100 coins' }).click();
  await expect(buy).toBeEnabled();
  await page.screenshot({ path: 'test-results/cookbook-for-sale.png' });

  // Bought: the paper comes off, and the book is there to open.
  const before = await coins(page);
  await buy.click();
  await page.waitForTimeout(550);
  await page.screenshot({ path: 'test-results/cookbook-unwrapping.png' });
  await onStand(page, 'Dead of Morning');
  expect(await coins(page)).toBe(before - 150);
  await page.screenshot({ path: 'test-results/cookbook-bought.png' });
  await openBook(page, 'Dead of Morning');
  await expect(book.locator('.cookbook-recipe').nth(0)).toContainText('Brain Jelly Toast');

  // Back goes to the bookcase, with the same book still out.
  await book.getByRole('button', { name: 'Back to the bookcase' }).click();
  await onStand(page, 'Dead of Morning');
  await book.getByRole('button', { name: 'Close' }).click();
  await expect(book).toBeHidden();
  await expect(page.locator('.bookcase-canvas')).toHaveCount(0); // back in the HUD's shelf

  // The book used last comes out the next time.
  await open(page);
  await onStand(page, 'Dead of Morning');
  expect(errors).toEqual([]);
});

test('books are chosen by the arrows, by their spines and by the keyboard', async ({ page }) => {
  await startGame(page, '?dev&preset=endgame');
  await open(page);
  const book = cookbook(page);
  const next = book.getByRole('button', { name: 'Next book' });
  await onStand(page, 'The Graveyard Grill');
  await expect(book.getByRole('button', { name: 'Previous book' })).toBeDisabled();
  await next.click();
  await onStand(page, 'Dead of Morning');
  await book.getByRole('button', { name: "Take out The Butcher's Crypt" }).click();
  await onStand(page, "The Butcher's Crypt");
  await page.screenshot({ path: 'test-results/cookbook-all-books.png' });

  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight'); // faster than the books
  await onStand(page, 'The Gut Noodle House');
  await expect(next).toBeDisabled();

  // Tab reaches the buttons, and Escape goes back one step at a time.
  const cook = book.getByRole('button', { name: 'Cook from The Gut Noodle House' });
  await cook.focus();
  await page.keyboard.press('Enter');
  await expect(book).toContainText('Page 1 of 3');
  await page.keyboard.press('Escape');
  await onStand(page, 'The Gut Noodle House');
  await page.keyboard.press('Escape');
  await expect(book).toBeHidden();
});

test('nothing in an open book moves when a page lands, and tears show paper', async ({ page }) => {
  // The diner hardly moves, so nothing written on the pages changes meanwhile.
  await startGame(page, '?dev&preset=endgame&speed=0.001');
  await open(page);
  await cookbook(page).getByRole('button', { name: "Take out The Witch's Cauldron" }).click();
  await openBook(page, "The Witch's Cauldron");
  // Out of the way: a button that lands under the pointer lights up a moment later.
  await page.mouse.move(2, 2);
  await page.waitForTimeout(700); // open, and its pictures in
  await page.keyboard.press('ArrowRight');
  await expect(cookbook(page)).toContainText('Page 2 of 3');
  await expect(cookbook(page).locator('.cookbook-recipe')).toHaveCount(4); // landed
  const landed = await drawn(page);
  await page.waitForTimeout(400);
  expect(await drawn(page)).toBe(landed);
  await page.screenshot({ path: 'test-results/cookbook-torn-pages.png' });
});

test('with reduced motion everything is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startGame(page, '?dev&preset=late');
  await open(page);
  await onStand(page, 'The Graveyard Grill');
  const before = await drawn(page);
  await page.waitForTimeout(500);
  expect(await drawn(page)).toBe(before); // no parcel hops
});

for (const [name, width, height] of [
  ['sideways', 844, 390],
  ['upright', 390, 844],
  ['small upright', 375, 667],
] as const)
  test(`the bookcase fits a phone held ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startGame(page, '?dev&preset=late');
    await open(page);
    const book = cookbook(page);
    await onStand(page, 'The Graveyard Grill');
    const file = `test-results/cookbook-phone-${name.replace(' ', '-')}`;
    /** Every button is on the screen, big enough for a finger, with nothing over it. */
    const check = async () => {
      for (const button of await book.getByRole('button').all()) {
        await expect(button).toBeInViewport({ ratio: 0.95 });
        const box = (await button.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
        if (await button.isEnabled()) await button.click({ trial: true });
      }
    };
    await check();
    await page.screenshot({ path: `${file}.png` });
    await openBook(page);
    await check();
    await page.screenshot({ path: `${file}-book.png` });
  });
