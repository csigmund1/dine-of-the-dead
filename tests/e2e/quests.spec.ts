import { expect, test, type Page } from '@playwright/test';
import type { QuestSize } from '../../src/sim/quests';
import {
  cheat,
  coins,
  expectAllPressable,
  inQuests,
  jar,
  openQuests,
  quests,
  reduceMotion,
  startGame,
  waitForScene,
} from './helpers';

const hat = (page: Page) => page.getByRole('button', { name: /^Quests/ });
const xp = (page: Page) => page.evaluate(() => window.__session!.state.xp);
const finish = (page: Page, size: QuestSize) =>
  page.evaluate((s) => {
    const quest = window.__session!.state.quests.onBoard[s];
    quest.have = quest.need;
  }, size);
/** Presses Next until Digby has nothing more to say. */
async function hearAll(page: Page): Promise<void> {
  const next = inQuests(page, 'Next');
  await expect(async () => {
    if ((await next.count()) > 0) await next.click({ timeout: 300 });
    await expect(next).toHaveCount(0, { timeout: 50 });
  }).toPass({ intervals: [0] });
}

test('Digby introduces himself, then puts up three notices', async ({ page }) => {
  const errors = await startGame(page, '?dev');
  await expect(hat(page)).toHaveAccessibleName('Quests, Digby has something to say');
  await page.waitForTimeout(300); // the shelves are drawn
  await page.screenshot({ path: 'test-results/quests-hat-new.png' });
  await openQuests(page);
  await expect(quests(page)).toContainText('Digby Graves says: I keep the graves.');
  await expect(inQuests(page, /^Swap/)).toHaveCount(0);
  await page.screenshot({ path: 'test-results/quests-meeting.png' });

  // Closed half-way, he begins again the next time.
  await inQuests(page, 'Next').click();
  await page.keyboard.press('Escape');
  await expect(quests(page)).toBeHidden();
  await expect(hat(page)).toBeFocused();
  await openQuests(page);
  await expect(quests(page)).toContainText('I keep the graves.');
  await hearAll(page);
  await expect(quests(page)).toContainText('You cook, I bring guests.');
  await expect(quests(page)).toContainText(
    'The first wake (story, chapter 1): Serve 40 Brain Burger. 0 of 40.',
  );
  await expect(inQuests(page, /^Swap/)).toHaveCount(2); // the story can't be swapped
  await page.screenshot({ path: 'test-results/quests-board.png' });
  await inQuests(page, 'Close').click();
  await expect(hat(page)).toHaveAccessibleName('Quests');
  expect(errors).toEqual([]);
});

test('a finished quest is announced, collected for XP and replaced', async ({ page }) => {
  const errors = await startGame(page, '?dev&preset=mid');
  await openQuests(page);
  await hearAll(page);
  await inQuests(page, 'Close').click();
  await finish(page, 'small');
  await expect(page.getByText(/^Quest done: /)).toBeVisible();
  await expect(hat(page)).toHaveAccessibleName('Quests, one is done');
  await page.screenshot({ path: 'test-results/quests-hat-done.png' });

  await openQuests(page);
  const before = await xp(page);
  await page.screenshot({ path: 'test-results/quests-done.png' });
  await inQuests(page, /^Collect/).click();
  const gained = (await xp(page)) - before;
  expect(gained).toBeGreaterThanOrEqual(72); // 5% of level 6, and what was served meanwhile
  await page.screenshot({ path: 'test-results/quests-paid.png' });
  await expect(inQuests(page, /^Collect/)).toHaveCount(0);
  await expect(inQuests(page, /^Swap/)).toHaveCount(2); // a new one is up
  await expect(jar(page)).toHaveAccessibleName(/^Level 6/);
  expect(errors).toEqual([]);
});

test('a quest is swapped for coins, if there are enough', async ({ page }) => {
  await reduceMotion(page);
  await startGame(page, '?dev&speed=0.001&preset=mid');
  await openQuests(page);
  await hearAll(page);
  const small = inQuests(page, /^Swap .* 60 coins$/);
  const [name, had] = [await small.getAttribute('aria-label'), await coins(page)];
  await small.click();
  expect(await coins(page)).toBe(had - 60);
  await expect(small).not.toHaveAccessibleName(name!);

  await page.evaluate(() => (window.__session!.state.coins = 59));
  await expect(quests(page)).toContainText('You have 59 coins.');
  await small.dispatchEvent('click');
  await expect(quests(page)).toContainText('Another one costs 60 coins. You have 59. I can wait.');
  expect(await coins(page)).toBe(59);
  await page.screenshot({ path: 'test-results/quests-poor.png' });
});

test('the story goes on, and what he has not told yet is still there after a reload', async ({
  page,
}) => {
  await reduceMotion(page);
  const errors = await startGame(page, '?dev&speed=0.001');
  await openQuests(page);
  await hearAll(page);
  await page.evaluate(() => Object.assign(window.__session!.state, { level: 3, xp: 200 }));
  await finish(page, 'large');
  await inQuests(page, /^Collect .* The first wake$/).click();
  await expect(quests(page)).toContainText('not a dry plate in the house');
  await expect(quests(page)).toContainText('Second helpings (story, chapter 2)');

  await page.evaluate(() => window.__session!.save(Date.now()));
  await page.reload();
  await waitForScene(page);
  await expect(hat(page)).toHaveAccessibleName('Quests, Digby has something to say');
  await openQuests(page);
  await expect(quests(page)).toContainText('not a dry plate in the house');
  await hearAll(page);
  await expect(quests(page)).toContainText('the first was only a rehearsal');
  await inQuests(page, 'Close').click();
  await expect(hat(page)).toHaveAccessibleName('Quests');
  expect(errors).toEqual([]);
});

test('all six chapters can be played to the end of the story', async ({ page }) => {
  await reduceMotion(page);
  const errors = await startGame(page, '?dev&speed=0.001');
  await openQuests(page);
  await hearAll(page);
  await page.evaluate(() => Object.assign(window.__session!.state, { level: 15, xp: 30_000 }));
  for (const title of [
    'The first wake',
    'Second helpings',
    'The family reunion',
    'The rival',
    'The quiet grave',
    'The last wake',
  ]) {
    await expect(quests(page)).toContainText(`${title} (story, chapter`);
    await cheat(page, 'Finish quests');
    await inQuests(page, new RegExp(`^Collect .* ${title}$`)).click();
    await hearAll(page);
  }
  await expect(quests(page)).toContainText('Keep us a table by the window, would you?');
  await expect(quests(page)).not.toContainText('(story, chapter');
  await expect(quests(page)).toContainText('(large)');
  await page.screenshot({ path: 'test-results/quests-story-over.png' });
  expect(errors).toEqual([]);
});

for (const [name, width, height] of [
  ['sideways', 844, 390],
  ['sideways-small', 667, 375],
  ['upright', 390, 844],
  ['upright-small', 360, 640],
] as const)
  test(`on a phone everything can be pressed (${name})`, async ({ page }) => {
    await reduceMotion(page);
    await page.setViewportSize({ width, height });
    const errors = await startGame(page, '?dev&preset=mid&speed=0.001');
    await expect(hat(page)).toBeInViewport({ ratio: 0.9 });
    for (const button of await page.locator('.shelf-button:visible').all())
      await button.click({ trial: true }); // nothing covers another button
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/quests-hat-${name}.png` });
    await openQuests(page);
    await expectAllPressable(quests(page));
    await hearAll(page);
    await finish(page, 'small');
    await expect(inQuests(page, /^Collect/)).toBeVisible();
    await expectAllPressable(quests(page));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/quests-${name}.png` });
    expect(errors).toEqual([]);
  });
