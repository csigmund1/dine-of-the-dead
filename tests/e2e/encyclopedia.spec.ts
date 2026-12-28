import { expect, test, type Page } from '@playwright/test';
import {
  cheat,
  cookAt,
  guests,
  inGuests,
  itemOfKind,
  openGuests,
  startGame,
  stockCounter,
  waitForScene,
} from './helpers';

const words = (page: Page) => guests(page).locator('[aria-live]');
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/encyclopedia-${name}.png` });

test('a zombie that comes in is announced, and new in the scrapbook until it is looked at', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // the flips have a test of their own
  const errors = await startGame(page, '?dev&vip=high-roller&speed=20');
  await stockCounter(page, 20); // nobody comes to an empty counter
  await expect(page.locator('.notice-banner').first()).toHaveText('New zombie: The High Roller', {
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: 'Guests, someone new' })).toBeVisible();
  await page.locator('.shelf-side.left').screenshot({ path: 'test-results/hud-new-guest.png' });

  await openGuests(page);
  await expect(page.locator('.notice-banner')).toHaveCount(0);
  await expect(words(page)).toContainText('1 of 18 met.');
  await inGuests(page, 'Next page').click();
  await inGuests(page, 'Number 16, The High Roller, new').click();
  await expect(words(page)).toContainText('The High Roller. Favorite food: not known yet. Came in');
  await inGuests(page, 'Back to the photos').click();
  await expect(inGuests(page, 'Number 16, The High Roller')).toBeVisible(); // no longer new
  await page.keyboard.press('Escape');
  await expect(guests(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Guests', exact: true })).toBeFocused();
  expect(errors).toEqual([]);
});

test('who has been in, and who is new, is there after a reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await startGame(page, '?dev&vip=glutton&speed=20');
  await stockCounter(page, 60);
  await expect(page.locator('.notice-banner').first()).toHaveText('New zombie: The Glutton', {
    timeout: 20_000,
  });
  await openGuests(page);
  await inGuests(page, 'Next page').click();
  await inGuests(page, 'Number 15, The Glutton, new').click();
  await expect(words(page)).toContainText('The Glutton. Favorite food');
  await page.waitForTimeout(200); // looked at
  await page.goto('/?dev&speed=0.001');
  await waitForScene(page);
  await expect(page.getByRole('button', { name: 'Guests', exact: true })).toBeVisible();
  await openGuests(page);
  await expect(words(page)).toContainText('1 of 18 met.');
  await inGuests(page, 'Next page').click();
  await inGuests(page, 'Number 15, The Glutton').click();
  await expect(words(page)).toContainText('Came in');
  await shot(page, 'after-reload');
  await expect(page.locator('.notice-banner')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('one not met yet gives nothing away', async ({ page }) => {
  await startGame(page, '?dev&speed=0.001');
  await openGuests(page);
  await expect(words(page)).toContainText('0 of 18 met.');
  await shot(page, 'none-met');
  await inGuests(page, 'Number 3, not met yet').click();
  await expect(words(page)).toHaveText('Number 3 of 18. Has not been in yet.');
  await expect(inGuests(page, 'Back to the photos')).toBeVisible();
  await shot(page, 'not-met');
  expect(await guests(page).innerHTML()).not.toMatch(/Rigor|Donut/);
});

test('the arrows run on from the photos to the first zombie, and to the last', async ({ page }) => {
  const errors = await startGame(page, '?dev&preset=late&speed=0.001');
  await cheat(page, 'Meet everyone');
  await openGuests(page);
  await expect(words(page)).toHaveText('Zombies. 18 of 18 met. Page 1 of 3.');
  await expect(inGuests(page, 'Previous page')).toBeDisabled();
  await shot(page, 'photos');
  await inGuests(page, 'Next page').click();
  await expect(words(page)).toContainText('Page 2 of 3.');
  await shot(page, 'photos-2');
  await inGuests(page, 'Next page').click();
  await expect(words(page)).toContainText('Page 3 of 3.');
  await inGuests(page, 'Next zombie').click();
  await expect(words(page)).toHaveText(
    'Number 1 of 18. Plain Morty. Favorite food: Brain Burger. Came in once. ' +
      'Came in for a burger once and never really left.',
  );
  await expect(inGuests(page, 'Back to the photos')).toBeVisible();
  await shot(page, 'zombie');
  await page.keyboard.press('ArrowLeft');
  await expect(words(page)).toContainText('Page 3 of 3.');

  // The last one, whose favorite is a secret dish.
  await inGuests(page, /^Number 18, The Wandering Chef/).click();
  await expect(words(page)).toContainText('Favorite food: not known yet.');
  await expect(inGuests(page, 'Next zombie')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(inGuests(page, /^Number 18/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('Stats counts what the diner earns, spends, cooks and serves', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=20');
  await openGuests(page);
  await inGuests(page, 'Stats').click();
  await expect(words(page)).toContainText('Coins earned: 0.');
  await expect(words(page)).toContainText('Most cooked: Nothing yet.');
  await page.keyboard.press('Escape');

  await cookAt(page, (await itemOfKind(page, 'stove')).tile);
  await page.waitForFunction(() => window.__session!.state.stats.coinsEarned > 0);
  await page.evaluate(() => (window.__session!.clock.timeScale = 0.001));
  const { coinsEarned, coinsSpent } = await page.evaluate(() => window.__session!.state.stats);
  await openGuests(page);
  await inGuests(page, 'Stats').click();
  await expect(words(page)).toContainText(`Coins earned: ${coinsEarned}.`);
  await expect(words(page)).toContainText(`Coins spent: ${coinsSpent}. On dishes: ${coinsSpent}.`);
  await expect(words(page)).toContainText('Dishes cooked: 1. Most cooked: Brain Burger (1).');
  await expect(inGuests(page, /^Next/)).toHaveCount(0);
  await page.waitForTimeout(1200); // its pages have landed
  await shot(page, 'stats');
  expect(errors).toEqual([]);
});

test('Settings is there but not ready, and opening something else closes it', async ({ page }) => {
  await startGame(page, '?dev&speed=0.001');
  await openGuests(page);
  await inGuests(page, 'Settings').click();
  await expect(words(page)).toHaveText('Settings. Not ready yet.');
  await expect(inGuests(page, 'Settings, open')).toBeVisible();
  await expect(inGuests(page, /^Next/)).toHaveCount(0);
  await page.waitForTimeout(1200); // its pages have landed
  await shot(page, 'settings');
  await inGuests(page, 'Zombies').click();
  await expect(words(page)).toContainText('0 of 18 met.');
  await page.getByRole('button', { name: 'Shop', exact: true }).dispatchEvent('click');
  await expect(guests(page)).toBeHidden();
});

test('it swings open, and several pages flip to a zombie', async ({ page }) => {
  await startGame(page, '?dev&preset=late&speed=0.001');
  await cheat(page, 'Meet everyone');
  // The page's own clock, moved on by hand, so the pictures are of the same moments on any computer.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await page.getByRole('button', { name: 'Guests, someone new' }).click();
  const canvas = page.locator('.encyclopedia-canvas');
  const seen = new Set<string>();
  const look = async (name: string) => {
    seen.add((await canvas.screenshot()).toString('base64'));
    await shot(page, name);
  };
  await page.clock.runFor(300);
  await look('shut');
  await page.clock.runFor(120);
  await look('opening');
  await page.clock.runFor(600);
  await inGuests(page, /^Number 7/).click();
  await page.clock.runFor(330);
  await look('flipping');
  await page.clock.runFor(1200);
  await look('landed');
  expect(seen.size).toBe(4);
});

test('with less motion it is open at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startGame(page, '?dev&speed=0.001');
  await page.getByRole('button', { name: 'Guests' }).click();
  const frames = await page.evaluate(async () => {
    let count = 0;
    while (!document.querySelector('.encyclopedia button') && count < 100) {
      await new Promise(requestAnimationFrame);
      count++;
    }
    return count;
  });
  expect(frames).toBeLessThan(10);
});

for (const [name, width, height] of [
  ['phone-sideways', 844, 390],
  ['small-phone-sideways', 667, 375],
  ['phone-upright', 390, 844],
  ['small-phone-upright', 360, 640],
] as const)
  test(`fits a ${name.replaceAll('-', ' ')}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = await startGame(page, '?dev&preset=late&speed=0.001');
    await cheat(page, 'Meet everyone');
    await openGuests(page);
    await shot(page, name);
    const fits = async () => {
      for (const button of await guests(page).getByRole('button').all()) {
        const box = (await button.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
        // The picture is whole pixels of its own, so it can be one of the screen's larger.
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
        expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
      }
    };
    await fits();
    await inGuests(page, /^Number 5/).click();
    await expect(words(page)).toContainText('Captain Gangrene');
    await expect(inGuests(page, 'Back to the photos')).toBeVisible();
    await fits();
    await shot(page, `${name}-zombie`);
    await inGuests(page, 'Stats').click();
    await expect(words(page)).toContainText('Money. Coins earned');
    await expect(inGuests(page, 'Back to the photos')).toHaveCount(0);
    await page.waitForTimeout(1200); // its pages have landed
    await fits();
    await shot(page, `${name}-stats`);
    expect(errors).toEqual([]);
  });
