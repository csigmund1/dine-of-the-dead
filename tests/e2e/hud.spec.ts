import { expect, test, type Page } from '@playwright/test';
import { coinStack, coins, editSign, jar, startGame } from './helpers';

test('the jar draws the same pixels as the approved renderer at every fill', async ({ page }) => {
  await page.goto('/');
  // Both renderers come from the dev server as modules, so this runs as text in the page.
  const differing = await page.evaluate(`(async () => {
    const [ported, approved] = await Promise.all([
      import('/src/game/ui/shelf/jar.ts'),
      import('/art/final/xp-jar/render.js'),
    ]);
    const images = await Promise.all(['jar-shell', 'jar-eye', 'jar-bone'].map(async (name) => {
      const image = new Image();
      image.src = '/assets/hud/' + name + '.png';
      await image.decode();
      return image;
    }));
    const jars = [ported, approved].map(({ createJarRenderer }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 90, height: 90 });
      return { canvas, draw: createJarRenderer(canvas, ...images) };
    });
    let pixels = 0;
    for (let percent = 0; percent <= 100; percent++) {
      const [a, b] = jars.map(({ canvas, draw }) => {
        draw(percent / 100, percent * 0.37, 1 + percent % 30);
        return canvas.getContext('2d').getImageData(0, 0, 90, 90).data;
      });
      for (let i = 0; i < a.length; i += 4)
        if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) pixels++;
    }
    return pixels;
  })()`);
  expect(differing).toBe(0);
});

/** A picture of the bottom corners, once the shelves are drawn. */
const shelfShot = (page: Page, side: 'left' | 'right', path?: string) =>
  page.locator(`.shelf-side.${side}`).screenshot(path ? { path: `test-results/${path}` } : {});

/** The colour of one HUD pixel of a side's picture. */
const pixel = (page: Page, side: 'left' | 'right', x: number, y: number) =>
  page.evaluate(
    ([name, px, py]) => {
      const canvas = document.querySelector<HTMLCanvasElement>(`.shelf-side.${name} canvas`)!;
      return [...canvas.getContext('2d')!.getImageData(px, py, 1, 1).data].join();
    },
    [side, x, y] as const,
  );
const drawn = (page: Page) => expect.poll(() => pixel(page, 'right', 60, 125)).not.toBe('0,0,0,0');

test('the shelves show the restaurant and follow it', async ({ page }) => {
  const errors = await startGame(page, '?dev&preset=late');
  await drawn(page);
  await page.screenshot({ path: 'test-results/hud-late.png' });
  await expect(coinStack(page)).toHaveAccessibleName(/^8,0\d\d coins$/);
  await expect(jar(page)).toHaveAccessibleName(/^Level 10, \d+ of 1000 XP$/);

  // One more book on the shelf once the secret book is found.
  const before = await shelfShot(page, 'right');
  await page.evaluate(() => window.__session!.state.discoveredDishes.push('brainWellington'));
  await expect.poll(async () => (await shelfShot(page, 'right')).equals(before)).toBe(false);
  await shelfShot(page, 'right', 'hud-secret-book.png');
  expect(errors).toEqual([]);
});

test('a new cookbook comes as a parcel that hops with a New sticker until it is looked at', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev');
  await drawn(page);
  // The Grill alone, then a bookend.
  await shelfShot(page, 'right', 'hud-one-book.png');
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(page.getByRole('status')).toContainText('A parcel has come for you');
  await expect(page.getByRole('status')).not.toContainText('Dead of Morning');

  /** How many of the sticker's red pixels the shelf shows, and the row the highest is in. */
  const sticker = () =>
    page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.shelf-side.right canvas')!;
      const { data } = canvas.getContext('2d')!.getImageData(80, 70, 62, 40);
      const red = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 0xd8 && data[i + 1] === 0x50 && data[i + 2] === 0x4a)
          red.push(Math.floor(i / 4 / 62));
      return { count: red.length, top: Math.min(...red) };
    });
  await expect.poll(async () => (await sticker()).count).toBeGreaterThan(100);
  const rest = 128 - 7 - 35 - 70 + 1;
  await expect.poll(async () => (await sticker()).top).toBe(rest);
  await shelfShot(page, 'right', 'hud-parcel.png');
  await expect
    .poll(async () => (await sticker()).top, { intervals: [30], timeout: 6000 })
    .toBeLessThan(rest); // it hops

  // Looked at in the cookbook: no sticker, and it stays put.
  await page.getByRole('button', { name: 'Cookbook' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect.poll(async () => (await sticker()).count).toBeLessThan(20);
  await shelfShot(page, 'right', 'hud-parcel-seen.png');
  expect(errors).toEqual([]);
});

test('pressing the Edit sign turns edit mode on, and pressing it again ends it', async ({
  page,
}) => {
  await startGame(page);
  await drawn(page);
  const face = () => pixel(page, 'right', 14, 92); // on the sign's panel
  const off = await face();
  await editSign(page).click();
  await expect(editSign(page)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(face).not.toBe(off);
  await expect(editSign(page)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)'); // the sign shows
  await shelfShot(page, 'right', 'hud-edit-on.png');
  await editSign(page).click();
  await expect(editSign(page)).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(face).toBe(off);
});

test('the jar fills with the XP of this level and starts again on a new one', async ({ page }) => {
  await startGame(page);
  const xp = (to: number) => page.evaluate((n) => (window.__session!.state.xp = n), to);
  /** Rows of the jar's chamber that hold brine, by its colour. */
  const brine = () =>
    page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.shelf-jar')!;
      const { data } = canvas.getContext('2d')!.getImageData(24, 30, 1, 34);
      let rows = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > data[i + 2]! + 20) rows++;
      return rows;
    });
  await expect(jar(page)).toHaveAccessibleName('Level 1, 0 of 10 XP');
  expect(await brine()).toBe(0);
  // The empty glass is clear: only a faint tint over whatever is behind the jar.
  const glass = await page.evaluate(() => {
    const context = document.querySelector<HTMLCanvasElement>('.shelf-jar')!.getContext('2d')!;
    return [22, 40, 60].map((y) => context.getImageData(45, y, 1, 1).data[3]!);
  });
  for (const alpha of glass) expect(alpha).toBeLessThan(80);
  await shelfShot(page, 'left', 'hud-jar-empty.png');
  await xp(9);
  await expect(jar(page)).toHaveAccessibleName('Level 1, 9 of 10 XP');
  await expect.poll(brine).toBeGreaterThan(25);
  await shelfShot(page, 'left', 'hud-jar-full.png');
  await xp(10);
  await expect(jar(page)).toHaveAccessibleName('Level 2, 0 of 40 XP');
  await expect.poll(brine).toBeLessThan(3);
});

test('the keyboard reaches every shelf button in order, and only those', async ({ page }) => {
  await startGame(page, '');
  await drawn(page);
  const names: (string | null)[] = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    names.push(await page.evaluate(() => document.activeElement!.getAttribute('aria-label')));
  }
  expect(names).toEqual(['Edit', 'Shop', 'Cookbook', 'Brains, 0 points to spend']);
  await shelfShot(page, 'right', 'hud-focus.png');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Brain' })).toBeVisible();
});

test('the jar and the coins let taps through to the game', async ({ page }) => {
  await startGame(page);
  for (const thing of [jar(page), coinStack(page)]) {
    const box = (await thing.boundingBox())!;
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)!.closest('#game') !== null,
      [box.x + box.width / 2, box.y + box.height / 2] as const,
    );
    expect(hit).toBe(true);
  }
});

test('a fortune fits on the shelf, and Shop has every coin of it', async ({ page }) => {
  await startGame(page);
  await drawn(page);
  await page.evaluate(() => (window.__session!.state.coins = 1_275_000));
  await expect(coinStack(page)).toHaveAccessibleName('1,275,000 coins');
  await shelfShot(page, 'right', 'hud-fortune.png');
  await page.getByRole('button', { name: 'Shop' }).click();
  await expect(page.getByRole('dialog', { name: 'Shop' })).toContainText(
    'You have 1,275,000 coins',
  );
  expect(await coins(page)).toBe(1_275_000);
});

test('on a phone in landscape the same shelves fit, with every button on screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await startGame(page, '?dev&preset=late');
  await drawn(page);
  await page.screenshot({ path: 'test-results/hud-phone.png' });
  for (const name of ['Edit', 'Shop', 'Cookbook', /^Brains/])
    await expect(page.getByRole('button', { name }).first()).toBeInViewport({ ratio: 1 });
  await expect(coinStack(page)).toBeInViewport({ ratio: 1 });

  // The shop's list is longer than the screen, so it scrolls.
  await page.getByRole('button', { name: 'Shop' }).click();
  const shop = page.getByRole('dialog', { name: 'Shop' });
  await expect(shop).toBeInViewport({ ratio: 1 });
  await shop.getByRole('button', { name: 'Close' }).click();
  await expect(shop).toBeHidden();
});

test('on an upright phone the left shelf keeps clear of the right one', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startGame(page);
  await page.evaluate(() => window.__session!.state.ownedNodes.push('street-big'));
  await drawn(page);
  await expect(page.getByRole('button', { name: 'Ring the dinner bell' })).toBeVisible();
  await page.screenshot({ path: 'test-results/hud-upright.png' });
  // Nothing covers another button: a trial click checks what is on top.
  for (const button of await page.locator('.shelf-button').all())
    await button.click({ trial: true });
  const jarBox = (await jar(page).boundingBox())!;
  const editBox = (await editSign(page).boundingBox())!;
  expect(jarBox.y + jarBox.height).toBeLessThanOrEqual(editBox.y);
});
