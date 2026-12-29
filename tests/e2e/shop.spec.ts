import { expect, test, type Page } from '@playwright/test';
import {
  cheat,
  clickTile,
  coins,
  editSign,
  enterEditMode,
  expectAllPressable,
  inShop,
  itemLook,
  items,
  openShop,
  selectedItemId,
  selectedTile,
  shop,
  startGame,
  turnArrowScreenPos,
  reduceMotion,
} from './helpers';

const floorSize = (page: Page) => page.evaluate(() => window.__session!.state.floorSize);

test('buying a table places it, selected in edit mode, ready to move', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  const before = (await items(page)).length;
  await openShop(page);
  await expect(shop(page)).toContainText('A customer with a pulse.');
  await page.screenshot({ path: 'test-results/shop-counter.png' });

  await inShop(page, 'Catalogue').click();
  // What is locked is shown, with its level, and has nothing to buy it with.
  await inShop(page, 'Stoves').click();
  await inShop(page, 'Grimy stove, 150 coins, for sale from level 2').click();
  await expect(shop(page)).toContainText('Cooks every dish. For sale from level 2.');
  await expect(inShop(page, /^Buy/)).toHaveCount(0);
  await page.screenshot({ path: 'test-results/shop-kitchen.png' });
  await inShop(page, 'Seats').click();
  await inShop(page, 'Grimy table, 60 coins').click();
  await expect(shop(page)).toContainText('Grimy table: 60. You have 2.');
  await page.screenshot({ path: 'test-results/shop-catalogue.png' });
  await inShop(page, 'Buy Grimy table for 60 coins').click();
  await expect(shop(page)).toContainText('Sold.');
  expect(await coins(page)).toBe(40);

  await expect(shop(page)).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Grimy table bought. Drag it into place.');
  const all = await items(page);
  expect(all).toHaveLength(before + 1);
  const table = all.at(-1)!;
  expect(table.kind).toBe('table');
  await expect(editSign(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await selectedItemId(page)).toBe(table.id);
  expect(await turnArrowScreenPos(page, 'right')).not.toBeNull();
  await page.screenshot({ path: 'test-results/shop-bought.png' });
  expect(errors).toEqual([]);
});

test('every kind has a page of its own, with each style sold by itself', async ({ page }) => {
  const errors = await startGame(page, '?dev&preset=late');
  await openShop(page);
  await inShop(page, 'Catalogue').click();
  const styles = ['Grimy', 'High-class', 'Midnight', 'Retro diner'];
  const pages = {
    Kitchen: { Stoves: 'stove', Sinks: 'sink', Counters: 'counter' },
    Seats: { Tables: 'table', Chairs: 'chair' },
  };
  for (const [part, kinds] of Object.entries(pages)) {
    await inShop(page, part).click();
    for (const [name, kind] of Object.entries(kinds)) {
      await inShop(page, name).click();
      for (const style of styles)
        await expect(inShop(page, new RegExp(`^${style} ${kind}, `))).toBeVisible();
      await expect(inShop(page, /^(?!Buy).* coins$/)).toHaveCount(styles.length);
      await page.mouse.move(5, 5);
      await page.screenshot({ path: `test-results/shop-page-${kind}.png` });
    }
  }
  // The style picked last is the one the next page opens at.
  await inShop(page, 'High-class chair, 20 coins').click();
  await inShop(page, 'Tables').click();
  await expect(shop(page)).toContainText('High-class table: 60. You have 0.');
  await inShop(page, 'Midnight table, 60 coins').click();
  await inShop(page, 'Buy Midnight table for 60 coins').click();
  await expect(shop(page)).toBeHidden();
  const table = (await items(page)).at(-1)!;
  expect(table).toMatchObject({ kind: 'table', set: 'midnight' });
  expect(await itemLook(page, table.id)).toEqual({
    texture: 'furniture',
    frame: 'table-midnight-sw-0',
  });
  expect(errors).toEqual([]);
});

test('the board shows what a new level brought, and opens the catalogue at it', async ({
  page,
}) => {
  await startGame(page, '?dev');
  await openShop(page);
  await inShop(page, 'Mort says: Table').click();
  await expect(shop(page)).toContainText('Another table means another guest.');
  await inShop(page, 'Back to the counter').click();

  // It changes while the shop is open, and so does what he says of the coins.
  await cheat(page, 'Level up');
  await expect(page.locator('.level-banner')).toContainText('New in the shop: Stove');
  await inShop(page, 'New in: Stove').click();
  await expect(shop(page)).toContainText('Cooks every dish. You are 50 short.');
  await expect(inShop(page, /^Buy Grimy stove/)).toHaveAccessibleName(
    'Buy Grimy stove for 150 coins, you need 50 more coins',
  );
  await expect(inShop(page, /^Buy Grimy stove/)).toBeDisabled();
  await cheat(page, '+100 coins');
  await expect(inShop(page, 'Buy Grimy stove for 150 coins')).toBeEnabled();
  await expect(shop(page)).not.toContainText('short');
});

test('a bigger floor adds a row and a column and leaves the furniture in place', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev');
  const before = await items(page);
  await openShop(page);
  await inShop(page, 'Bigger floor').click();
  await expect(shop(page)).toContainText('For sale from level 3.');
  await inShop(page, 'Back to the counter').click();
  for (let i = 0; i < 2; i++) await cheat(page, 'Level up');
  for (let i = 0; i < 3; i++) await cheat(page, '+100 coins');

  // The label is there until the plan has been looked at.
  await inShop(page, 'Bigger floor, new').click();
  await expect(inShop(page, /^Buy Bigger floor/)).toBeVisible();
  await page.screenshot({ path: 'test-results/shop-plan.png' });
  await inShop(page, 'Back to the counter').click();
  await inShop(page, /^Bigger floor$/).click();
  await inShop(page, 'Buy Bigger floor 7×7 for 300 coins').click();

  await expect.poll(() => floorSize(page)).toBe(7);
  await expect(shop(page)).toBeHidden();
  await expect(page.locator('.notice-banner')).toHaveText('Your floor is now 7×7.');
  await expect(editSign(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await items(page)).toEqual(before);
  // The new corner tile is on screen and can be tapped.
  await enterEditMode(page);
  await clickTile(page, { col: 6, row: 6 });
  expect(await selectedTile(page)).toEqual({ col: 6, row: 6 });
  await page.screenshot({ path: 'test-results/bigger-floor.png' });
  expect(errors).toEqual([]);
});

test('you come in through the doors, but not right after buying', async ({ page }) => {
  await startGame(page, '?dev&preset=late');
  const drawnAt = async (ms: number, name: string) => {
    await page.getByRole('button', { name: 'Shop', exact: true }).click();
    await page.waitForTimeout(ms);
    await page.screenshot({ path: `test-results/${name}.png` });
  };
  await drawnAt(450, 'shop-doors');
  await expect(inShop(page, 'Catalogue')).toHaveCount(0); // still on the way in
  await page.mouse.click(600, 300); // a press hurries
  await expect(inShop(page, 'Catalogue')).toBeVisible({ timeout: 200 });

  await inShop(page, 'Catalogue').click();
  await inShop(page, 'Buy Grimy stove for 150 coins').click();
  await expect(shop(page)).toBeHidden();
  await drawnAt(420, 'shop-again');
  await expect(inShop(page, 'Catalogue')).toBeVisible({ timeout: 200 });
});

test('the keyboard alone buys, goes back and leaves', async ({ page }) => {
  await startGame(page, '?dev&preset=late');
  const before = (await items(page)).length;
  const opener = page.getByRole('button', { name: 'Shop', exact: true });
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(inShop(page, 'Catalogue')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(inShop(page, 'Mort says: Stove')).toBeFocused();
  await page.screenshot({ path: 'test-results/shop-focus.png' });
  await inShop(page, 'Catalogue').focus();
  await page.keyboard.press('Enter');
  await expect(inShop(page, /^Buy Grimy stove/)).toBeVisible(); // the catalogue has slid in
  await page.keyboard.press('ArrowDown');
  await expect(shop(page)).toContainText('Midnight stove: 150.');
  await page.keyboard.press('ArrowLeft');
  await expect(shop(page)).toContainText('High-class stove: 150.');
  await page.keyboard.press('ArrowDown');
  await expect(shop(page)).toContainText('Retro diner stove: 150.');
  await page.keyboard.press('ArrowRight'); // the last one
  await expect(shop(page)).toContainText('Retro diner stove: 150.');
  await page.keyboard.press('Escape');
  await expect(inShop(page, 'Close')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(shop(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page.locator('.shop-canvas')).toHaveCount(0);

  await page.keyboard.press('Enter');
  await inShop(page, 'Catalogue').focus();
  await page.keyboard.press('Enter');
  // It opens at the style picked last.
  await expect(inShop(page, /^Buy Retro diner stove/)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(shop(page)).toContainText('Sold.');
  expect(await page.evaluate(() => window.__session!.state.items.length)).toBe(before + 1);
});

test('leaving while the stamp comes down still gives you what you bought', async ({ page }) => {
  await startGame(page, '?dev');
  await openShop(page);
  await inShop(page, 'Catalogue').click();
  await inShop(page, 'Seats').click();
  await inShop(page, 'Chairs').click();
  await inShop(page, 'Grimy chair, 20 coins').click();
  await inShop(page, 'Buy Grimy chair for 20 coins').click();
  await page.keyboard.press('Escape');
  await expect(shop(page)).toHaveCount(0);
  expect(await selectedItemId(page)).toBe((await items(page)).at(-1)!.id);
});

test.describe('with less motion', () => {
  test.beforeEach(({ page }) => reduceMotion(page));

  test('there are no doors and nothing slides', async ({ page }) => {
    await startGame(page, '?dev&preset=late');
    await openShop(page); // its pictures are loaded from here on
    await page.keyboard.press('Escape');
    await expect(shop(page)).toHaveCount(0);

    // Counted in frames, so a slow machine can't fail it: a frame moves the shop on by 50 ms at most,
    // so the doors take 19 or more, a sheet 7 and the stamp 18.
    const pressAndCount = (press: string, until: string | null) =>
      page.evaluate(
        async ([press, until]) => {
          const named = (name: string) =>
            [...document.querySelectorAll('button')].find((b) =>
              (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith(name),
            );
          const isOver = () =>
            until ? named(until) : !document.querySelector('[role="dialog"][aria-label="Shop"]');
          named(press!)!.click();
          let frames = 0;
          for (; !isOver() && frames < 60; frames++) await new Promise(requestAnimationFrame);
          return frames;
        },
        [press, until] as const,
      );
    expect(await pressAndCount('Shop', 'Staff')).toBeLessThan(5);
    expect(await pressAndCount('Staff', 'Hire Worker')).toBeLessThan(5);
    expect(await pressAndCount('Hire Worker', null)).toBeLessThan(5);
  });
});

async function checkButtons(page: Page, file: string): Promise<void> {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/shop-phone-${file}.png` });
  await expectAllPressable(shop(page));
}

for (const [name, width, height] of [
  ['sideways', 844, 390],
  ['upright', 390, 844],
  ['small and sideways', 667, 375],
  ['small and upright', 375, 667],
] as const)
  test.describe(`on a phone held ${name}`, () => {
    test.use({ viewport: { width, height } });
    const file = name.replaceAll(' ', '-');

    test('the counter, the staff board and the plan fit', async ({ page }) => {
      await startGame(page, '?dev&preset=late');
      await openShop(page);
      await checkButtons(page, `${file}-counter`);
      for (const [sheet, picture] of [
        ['Staff', 'staff'],
        [/^Bigger floor/, 'plan'],
      ] as const) {
        await inShop(page, sheet).click();
        await checkButtons(page, `${file}-${picture}`);
        await inShop(page, 'Back to the counter').click();
        await expect(inShop(page, 'Close')).toBeVisible();
      }
      await inShop(page, 'Close').click();
      await expect(shop(page)).toHaveCount(0);
    });

    test('the pages of the catalogue fit', async ({ page }) => {
      await startGame(page, '?dev&preset=late');
      await openShop(page);
      await inShop(page, 'Catalogue').click();
      await checkButtons(page, `${file}-stoves`);
      for (const kind of ['Sinks', 'Counters']) {
        await inShop(page, kind).click();
        await checkButtons(page, `${file}-${kind.toLowerCase()}`);
      }
      await inShop(page, 'Seats').click();
      await inShop(page, 'Chairs').click();
      await checkButtons(page, `${file}-chairs`);
    });
  });
