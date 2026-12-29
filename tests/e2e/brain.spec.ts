import { expect, test, type Page } from '@playwright/test';
import { LOBES, SKILL_NODES, type Lobe, type NodeId } from '../../src/sim/skillNodes';
import { coins, startGame, reduceMotion } from './helpers';

const brain = (page: Page) => page.getByRole('dialog', { name: 'Brain' });
/** A node, or one of the four parts of the whole brain, by its id. */
const spot = (page: Page, id: NodeId | Lobe) => brain(page).locator(`[data-hit="${id}"]`);
const press = (page: Page, name: string | RegExp) => brain(page).getByRole('button', { name });

async function openBrain(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Brains/ }).click();
  await expect(spot(page, 'kitchen')).toBeVisible();
}
async function goTo(page: Page, lobe: Lobe): Promise<void> {
  await spot(page, lobe).click();
  await expect(spot(page, `${lobe}-big`)).toBeVisible();
  await page.waitForTimeout(700); // it glides in
}
/** The dev cheat, which the brain covers. */
const levelUp = (page: Page) =>
  page.getByRole('button', { name: 'Level up' }).dispatchEvent('click');

/** Owns a good part of the tree, to see every look of a node. */
const ownSome = (page: Page, brains = 6) =>
  page.evaluate((left) => {
    const { state } = window.__session!;
    state.brains = left;
    state.ownedNodes = [1, 2, 3, 4, 'left', 7, 8, 5, 6, 'bridgeA', 'bridgeB'].map(
      (slot) => `kitchen-${slot}` as NodeId,
    );
  }, brains);

test('nodes are bought along the web, then given back for coins', async ({ page }) => {
  const errors = await startGame(page);
  await openBrain(page);
  await expect(brain(page)).toContainText('0 brains to spend');
  await expect(spot(page, 'kitchen')).toHaveAccessibleName('Kitchen, 0 of 13 awake, look closer');
  await expect(spot(page, 'kitchen-1')).toHaveCount(0); // only lights from this far
  await page.screenshot({ path: 'test-results/brain-whole.png' });

  await goTo(page, 'kitchen');
  await expect(brain(page)).toContainText('It is fast asleep');
  await spot(page, 'kitchen-1').click();
  await expect(brain(page)).toContainText('Needs 1 brain, you have 0');
  await expect(press(page, /^Buy/)).toHaveCount(0);

  // Levelling up with the screen open brings its brains at once.
  await levelUp(page);
  await expect(brain(page)).toContainText('3 brains to spend');
  await expect(page.locator('.level-banner')).toBeVisible();
  await spot(page, 'kitchen-2').click();
  await expect(brain(page)).toContainText('Costs 1 brain. Wake one next to it first');

  await spot(page, 'kitchen-1').click();
  await expect(brain(page)).toContainText('Cook time −3%');
  await press(page, 'Buy for 1 brain').click();
  await expect(spot(page, 'kitchen-1')).toHaveAccessibleName(/, owned$/);
  await expect(brain(page)).toContainText('Awake');
  await spot(page, 'kitchen-2').click();
  await press(page, 'Buy for 1 brain').click();
  await expect(brain(page)).toContainText('1 brain to spend');

  // Reset asks first, then gives the brains back for 50 coins × the level.
  const before = await coins(page);
  await press(page, 'Reset for 100 coins').click();
  await expect(brain(page)).toContainText('get all 2 brains back?');
  await page.screenshot({ path: 'test-results/brain-reset.png' });
  await press(page, 'Keep everything').click();
  await expect(spot(page, 'kitchen-1')).toHaveAccessibleName(/, owned$/);
  await press(page, 'Reset for 100 coins').click();
  await press(page, 'Yes, reset for 100 coins').click();
  await expect(brain(page)).toContainText('3 brains to spend');
  await expect(spot(page, 'kitchen-1')).toHaveAccessibleName(/can be bought for 1 brain$/);
  expect(await coins(page)).toBe(before - 100);
  await press(page, 'Reset, Nothing to reset yet').click();
  await expect(brain(page)).toContainText('Nothing to reset yet.');
  expect(errors).toEqual([]);
});

test('lightning wakes a big node, and every way it can stand shows', async ({ page }) => {
  await startGame(page);
  await ownSome(page);
  await openBrain(page);
  await goTo(page, 'kitchen');
  await spot(page, 'kitchen-big').click();
  await expect(brain(page)).toContainText('Once a dish is half done it cooks by itself');
  await page.screenshot({ path: 'test-results/brain-in-reach.png' });
  await press(page, 'Buy for 5 brains').click();
  await expect(brain(page)).toContainText('1 brain to spend');
  await expect(brain(page)).not.toContainText('Awake'); // it is on its way
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/brain-strike.png' });
  await expect(brain(page)).toContainText('Awake');
  await page.waitForTimeout(1600);
  await spot(page, 'service-left').click();
  await expect(brain(page)).toContainText('Quick Hands');
  await page.screenshot({ path: 'test-results/brain-grown.png' });
});

test('a small node far off tells what it does', async ({ page }) => {
  await startGame(page);
  await openBrain(page);
  await goTo(page, 'dining');
  await spot(page, 'dining-9').click();
  await expect(brain(page)).toContainText('Better tips. Biggest tip +3% of the price.');
});

test('the keyboard does everything', async ({ page }) => {
  await startGame(page);
  await ownSome(page);
  await openBrain(page);
  await page.keyboard.press('ArrowUp');
  await expect(spot(page, 'kitchen')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(spot(page, 'service')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(spot(page, 'kitchen-big')).toBeVisible();
  await page.waitForTimeout(700);
  await page.keyboard.press('ArrowRight');
  await expect(brain(page)).toContainText('Brisk feet');
  await page.keyboard.press('Escape'); // puts the node away
  await expect(brain(page)).toContainText('Pick a part to wake up');
  await page.keyboard.press('Escape'); // the whole brain again
  await expect(spot(page, 'kitchen')).toBeVisible();
  await page.keyboard.press('+');
  await expect(spot(page, 'kitchen-1')).toBeVisible();
  await page.keyboard.press('0');
  await expect(spot(page, 'kitchen')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(brain(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Brains/ })).toBeFocused();
});

test('it is dragged, and zoomed with the wheel, two fingers or the buttons', async ({ page }) => {
  await startGame(page);
  await openBrain(page);
  await expect(press(page, /whole brain/i)).toHaveCount(0);
  await expect(press(page, 'Zoom out')).toHaveAttribute('aria-disabled', 'true');
  await goTo(page, 'service');
  const place = async (id: NodeId) => {
    const box = (await spot(page, id).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  // What is under the mouse stays there.
  const start = await place('service-1');
  await page.mouse.move(start.x, start.y);
  await page.mouse.wheel(0, -200);
  await page.waitForTimeout(600);
  const zoomed = await place('service-1');
  expect(Math.hypot(zoomed.x - start.x, zoomed.y - start.y)).toBeLessThan(8);
  const apart = async () => (await place('service-2')).x - (await place('service-1')).x;
  const wide = await apart();
  expect(wide).toBeGreaterThan(30);

  // A drag may start on a node, and does not press it.
  await page.mouse.down();
  await page.mouse.move(start.x - 120, start.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect(brain(page)).toContainText('It is fast asleep');
  const dragged = await place('service-1');
  expect(dragged.x - zoomed.x).toBeCloseTo(-120, -1);

  await brain(page).evaluate((area) => {
    const finger = (type: string, pointerId: number, clientX: number) =>
      area.dispatchEvent(
        new PointerEvent(type, { pointerId, clientX, clientY: 300, bubbles: true }),
      );
    finger('pointerdown', 7, 560);
    finger('pointerdown', 8, 720);
    finger('pointermove', 7, 600);
    finger('pointermove', 8, 680);
    finger('pointerup', 7, 600);
    finger('pointerup', 8, 680);
  });
  await page.waitForTimeout(400);
  await expect(press(page, 'Zoom in')).toHaveAttribute('aria-disabled', 'false');
  for (let i = 0; i < 3 && (await spot(page, 'kitchen').count()) === 0; i++) {
    await press(page, 'Zoom out').click();
    await page.waitForTimeout(700);
  }
  await expect(spot(page, 'kitchen')).toBeVisible();
});

test('closing gives the diner back at once', async ({ page }) => {
  await startGame(page);
  await openBrain(page);
  await press(page, /^Close$/).click();
  await expect(brain(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Shop' }).click();
  await expect(page.getByRole('dialog', { name: 'Shop' })).toBeVisible();
  await expect(page.locator('.brain-canvas')).toHaveCount(0);
});

/** Frames within which something is there "at once"; with motion it takes about 20. */
const AT_ONCE = 5;

/**
 * Presses `hit` and counts the frames drawn until the brain has `sign` (a selector, or words on it).
 * Frames, not time: a busy computer draws each one later, but not more of them.
 */
const framesUntil = (page: Page, hit: string, sign: string): Promise<number> =>
  brain(page).evaluate(
    async (dialog, [hit, sign]) => {
      const there = () =>
        sign.startsWith('[') ? dialog.querySelector(sign) : dialog.textContent.includes(sign);
      dialog.querySelector<HTMLElement>(`[data-hit="${hit}"]`)!.click();
      let frames = 0;
      while (!there() && frames < 600) {
        await new Promise(requestAnimationFrame);
        frames++;
      }
      return frames;
    },
    [hit, sign] as const,
  );

test.describe('with less motion', () => {
  test.beforeEach(({ page }) => reduceMotion(page));

  test('everything is there at once', async ({ page }) => {
    await startGame(page);
    await ownSome(page);
    await openBrain(page);
    expect(await framesUntil(page, 'kitchen', '[data-hit="kitchen-big"]')).toBeLessThan(AT_ONCE);
    await spot(page, 'kitchen-big').click();
    await expect(press(page, 'Buy for 5 brains')).toBeVisible();
    expect(await framesUntil(page, 'buy', 'Awake')).toBeLessThan(AT_ONCE);
  });
});

for (const [name, width, height] of [
  ['a wide screen', 1280, 720],
  ['a phone on its side', 844, 390],
  ['an upright phone', 390, 844],
] as const)
  test.describe(`on ${name}`, () => {
    test.use({ viewport: { width, height } });

    test('every node can be pressed in its part, and nothing is too small', async ({ page }) => {
      await startGame(page);
      await ownSome(page);
      await openBrain(page);
      const file = `test-results/brain-${width}`;
      await page.waitForTimeout(700); // the nerves have grown
      await page.screenshot({ path: `${file}-whole.png` });
      for (const lobe of LOBES) {
        await goTo(page, lobe);
        for (const { id } of SKILL_NODES.filter((n) => n.lobe === lobe && !n.id.includes('bridge')))
          await expect(spot(page, id), id).toBeVisible();
        const small = await brain(page)
          .getByRole('button')
          .evaluateAll((all) =>
            all
              .map((node) => ({
                name: node.getAttribute('aria-label'),
                box: node.getBoundingClientRect(),
              }))
              .filter(
                ({ box: { left, top, right, bottom, width: w, height: h } }) =>
                  w < 38 ||
                  h < 38 ||
                  left < 0 ||
                  top < 0 ||
                  right > window.innerWidth + 3 ||
                  bottom > window.innerHeight + 3,
              )
              .map(({ name: label }) => label),
          );
        expect(small).toEqual([]);
        if (lobe === 'kitchen') await page.screenshot({ path: `${file}-part.png` });
        await page.keyboard.press('0');
        await expect(spot(page, lobe)).toBeVisible();
        await page.waitForTimeout(600);
      }
    });
  });

test('it follows the window when that changes', async ({ page }) => {
  await startGame(page);
  await openBrain(page);
  await goTo(page, 'street');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(spot(page, 'street-2')).toBeVisible();
  // It is drawn at the new size in the next frame.
  await expect
    .poll(() => page.locator('.brain-canvas').boundingBox())
    .toMatchObject({ width: 390, height: 844 });
});
