import { expect, test } from '@playwright/test';
import type { SpriteIndex } from '../../src/game/spriteIndex';
import { characterSprites, previewRows } from '../../src/preview/previewModel';

test('the sprite gallery shows each character standing, and a page per character plays its animations', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const index = (await (
    await page.request.get('/assets/sprites/index.json')
  ).json()) as SpriteIndex;
  const characters = characterSprites(index);

  // Gallery: one card per character, four to a row, named under its picture.
  await page.goto('/sprites.html');
  await expect(page.locator('#status')).toHaveText(/characters, loaded/);
  const cards = page.locator('#gallery > a');
  await expect(cards).toHaveCount(characters.length);
  for (const [name] of characters)
    await expect(
      cards.filter({ has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }) }),
    ).toHaveCount(1);
  const columns = await page
    .locator('#gallery')
    .evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(4);
  // Static objects (furniture, dishes) are on /objects.html, not here.
  for (const [name, entry] of Object.entries(index.sprites))
    if (entry.kind === 'object') await expect(page.getByRole('link', { name })).toHaveCount(0);
  // Nothing moves in the gallery, so the playback controls are hidden.
  await expect(page.getByRole('button', { name: 'Pause' })).toBeHidden();
  await page.screenshot({ path: 'test-results/sprite-gallery.png', fullPage: true });

  // Clicking a character's name opens its page, with its first animation chosen.
  await cards
    .filter({ hasText: /^zombie$/ })
    .locator('.name')
    .click();
  await expect(page).toHaveURL(/\?sprite=zombie&anim=idle$/);
  await expect(page.getByRole('heading', { name: /^zombie — / })).toBeVisible();
  const zombie = index.sprites['zombie'];
  if (!zombie) throw new Error('no zombie sprite');
  const rows = previewRows(zombie);
  const buttons = page.locator('#animations button');
  await expect(buttons).toHaveCount(rows.length);
  await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');

  // Each button shows that animation in its drawn facings only, no mirrors.
  await page.getByRole('button', { name: /^walk / }).click();
  await expect(page).toHaveURL(/anim=walk$/);
  await expect(page.getByRole('button', { name: /^walk / })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(buttons.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#views figcaption')).toHaveText(['SE', 'NE']);

  // Pausing stops the animation; Step moves it on by one frame.
  await page.getByRole('button', { name: 'Pause' }).click();
  const canvas = page.locator('#views canvas').first();
  const before = await canvas.screenshot();
  expect(await canvas.screenshot()).toEqual(before);
  await page.getByRole('button', { name: 'Step ▸' }).click();
  expect(await canvas.screenshot()).not.toEqual(before);
  await page.screenshot({ path: 'test-results/sprite-character.png', fullPage: true });

  // A link straight to an animation opens on it; the back link returns to the gallery.
  await page.goto('/sprites.html?sprite=zombie&anim=eat');
  await expect(page.getByRole('button', { name: /^eat / })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: '← All characters' }).click();
  await expect(cards).toHaveCount(characters.length);
  expect(errors).toEqual([]);
});

test('the Wandering Chef is marked as a VIP in the game, on its card and its page', async ({
  page,
}) => {
  await page.goto('/sprites.html');
  await expect(page.locator('#status')).toHaveText(/characters, loaded/);
  const card = page.getByRole('link', { name: 'zombie-wandering-chef' });
  await expect(card.locator('.vip')).toHaveText('VIP: Wandering Chef, in the game');
  await card.locator('.vip').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/sprite-page-chef-card.png', fullPage: false });

  await page.goto('/sprites.html?sprite=zombie-wandering-chef&anim=idle');
  await expect(page.locator('#characterName')).toContainText('VIP: Wandering Chef, in the game');
  await expect(page.locator('#characterName')).not.toContainText('not in the game');
});
