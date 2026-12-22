import { expect, test, type Page } from '@playwright/test';
import type { NodeId } from '../../src/sim/skillNodes';
import { coins, cookbook, drag, startGame } from './helpers';

const brain = (page: Page) => page.getByRole('dialog', { name: 'Brain' });
const node = (page: Page, id: NodeId) => brain(page).locator(`[data-node="${id}"]`);

const openBrain = (page: Page) => page.getByRole('button', { name: /^Brains/ }).click();

test('the brain screen buys nodes along the web, then resets them for coins', async ({ page }) => {
  const errors = await startGame(page);
  await openBrain(page);
  await expect(brain(page)).toContainText('0 brains to spend');
  await expect(brain(page).locator('[data-node]')).toHaveCount(60);
  await expect(node(page, 'kitchen-1')).toHaveAttribute('data-state', 'notEnoughBrains');
  await page.screenshot({ path: 'test-results/brain-empty.png' });

  // Levelling up with the screen open brings its brains at once.
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(brain(page)).toContainText('3 brains to spend');
  await node(page, 'kitchen-2').click();
  await expect(brain(page)).toContainText('Buy a node next to it first');
  const buy = brain(page).getByRole('button', { name: 'Buy · 1 brain' });
  await expect(buy).toBeDisabled();

  await node(page, 'kitchen-1').click();
  await expect(brain(page)).toContainText('Cook time −3%');
  await buy.click();
  await expect(node(page, 'kitchen-1')).toHaveAttribute('data-state', 'owned');
  await expect(node(page, 'kitchen-2')).toHaveAttribute('data-state', 'ok');
  await expect(page.getByRole('button', { name: 'Brains, 2 points to spend' })).toBeVisible();

  // Reset asks first, then gives the brains back for 50 coins × the level.
  const before = await coins(page);
  await brain(page).getByRole('button', { name: 'Reset · 100 coins' }).click();
  await brain(page).getByRole('button', { name: 'Keep' }).click();
  await expect(node(page, 'kitchen-1')).toHaveAttribute('data-state', 'owned');
  await brain(page).getByRole('button', { name: 'Reset · 100 coins' }).click();
  await page.screenshot({ path: 'test-results/brain-reset.png' });
  await brain(page).getByRole('button', { name: 'Yes, reset' }).click();
  await expect(node(page, 'kitchen-1')).toHaveAttribute('data-state', 'ok');
  await expect(brain(page)).toContainText('3 brains to spend');
  expect(await coins(page)).toBe(before - 100);
  expect(errors).toEqual([]);
});

test('the brain screen is the same size as the cookbook', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: 'Cookbook' }).click();
  const size = await cookbook(page).boundingBox();
  await cookbook(page).getByRole('button', { name: 'Close' }).click();
  await openBrain(page);
  expect(await brain(page).boundingBox()).toEqual(size);
});

/** Owns a good part of the tree, to see every look of a node. */
const ownSome = (page: Page) =>
  page.evaluate(() => {
    const { state } = window.__session!;
    state.brains = 4;
    state.ownedNodes = [1, 2, 3, 4, 'left', 7, 8, 'big', 5, 6, 'bridgeA', 'bridgeB'].map(
      (slot) => `kitchen-${slot}` as NodeId,
    );
  });

test('a partly grown brain on a wide screen', async ({ page }) => {
  await startGame(page);
  await ownSome(page);
  await openBrain(page);
  await node(page, 'service-4').click();
  await expect(brain(page)).toContainText('Pick-up and put-down speed +15%');
  await page.screenshot({ path: 'test-results/brain-grown.png' });
});

test.describe('on an upright phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the brain starts centred and drags around', async ({ page }) => {
    await startGame(page);
    await ownSome(page);
    await openBrain(page);
    const map = brain(page).locator('.brain-map');
    const left = () => map.evaluate((m) => m.scrollLeft);
    const start = await left();
    expect(start).toBeGreaterThan(100);
    await page.screenshot({ path: 'test-results/brain-phone.png' });

    const box = (await map.boundingBox())!;
    await drag(page, { x: box.x + 60, y: box.y + 200 }, { x: box.x + 160, y: box.y + 200 });
    expect(await left()).toBeCloseTo(start - 100, -1);

    // A node out of view can be tapped once it is scrolled to.
    await node(page, 'dining-1').click();
    await expect(brain(page)).toContainText('Zombie patience +5%');
  });
});
