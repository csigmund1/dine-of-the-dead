import { expect, type Locator, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import type { Customer } from '../../src/sim/customers';
import { nearestTile, type Tile } from '../../src/sim/grid';
import type { Point } from '../../src/game/iso';
import { PREFERENCES_KEY } from '../../src/game/preferences';
import type { TurnSide } from '../../src/game/pixels';
import type { Worker } from '../../src/sim/workers';
import type { ItemKind, ItemOf, PlacedItem } from '../../src/sim/items';
import type { SecretDishId } from '../../src/sim/secretDishes';

/**
 * Opens the game and waits for the restaurant scene. Returns a list that collects page errors. Only
 * ordinary zombies come (a new game's seed is random, so a VIP could turn up in any test), unless
 * the address forces a kind (`vip=`).
 */
export async function startGame(page: Page, query = '?dev'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`/${query}`);
  await expect(page.locator('#game canvas')).toBeVisible();
  await waitForScene(page);
  await page.evaluate(() => {
    window.__session!.options.forcedKind ??= 'normal';
  });
  return errors;
}

/** Turns on the game's own Reduced motion setting for every page opened from here on. */
export function reduceMotion(page: Page): Promise<unknown> {
  return page.addInitScript(
    (key) => localStorage.setItem(key, JSON.stringify({ reducedMotion: true })),
    PREFERENCES_KEY,
  );
}

export function waitForScene(page: Page): Promise<unknown> {
  return page.waitForFunction(() => window.__game?.scene.isActive('Restaurant'));
}

export function tileScreenPos(page: Page, tile: Tile): Promise<{ x: number; y: number }> {
  return page.evaluate(
    (t) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.tileToScreen(t),
    tile,
  );
}

export function selectedTile(page: Page): Promise<Tile | null> {
  return page.evaluate(
    () => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).editor.selectedTile,
  );
}

export function clickTile(page: Page, tile: Tile): Promise<void> {
  return tileScreenPos(page, tile).then((position) =>
    page.locator('#game canvas').click({ position }),
  );
}

export function selectedItemId(page: Page): Promise<number | null> {
  return page.evaluate(
    () => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).editor.selectedItemId,
  );
}

/** What a worker's sprite shows: animation key, mirroring, depth and screen bounds. */
export function workerLook(page: Page, index = 0) {
  return page.evaluate((i) => {
    const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
    return scene.probe.workerLook(window.__session!.state.workers[i]!.id)!;
  }, index);
}

/** What a customer's sprite shows, as workerLook; null while there is no such customer. */
export function customerLook(page: Page, index = 0) {
  return page.evaluate((i) => {
    const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
    const customer = window.__session!.state.customers[i];
    return (customer && scene.probe.customerLook(customer.id)) ?? null;
  }, index);
}

/** A customer's sound waves (see SceneProbe.soundWaves), or null if it has none. */
export function soundWaves(page: Page, index = 0) {
  return page.evaluate((i) => {
    const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
    const customer = window.__session!.state.customers[i];
    return (customer && scene.probe.soundWaves(customer.id)) ?? null;
  }, index);
}

/** Every customer's id, kind and the sprite (texture) it is drawn with, in one snapshot. */
export function customerSprites(page: Page) {
  return page.evaluate(() => {
    const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
    return window.__session!.state.customers.map((c) => ({
      id: c.id,
      kind: c.kind,
      look: c.look,
      sprite: scene.probe.customerSprite(c.id),
    }));
  });
}

/** The first worker's feet on screen (y) over the next `frames` animation frames. */
export function workerFootPerFrame(page: Page, frames: number): Promise<number[]> {
  return page.evaluate(
    (count) =>
      new Promise<number[]>((resolve) => {
        const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
        const id = window.__session!.state.workers[0]!.id;
        const out: number[] = [];
        const sample = () => {
          out.push(scene.probe.workerLook(id)!.bottom.y);
          if (out.length < count) requestAnimationFrame(sample);
          else resolve(out);
        };
        requestAnimationFrame(sample);
      }),
    frames,
  );
}

/** The game's sim time (ms). */
export const simTime = (page: Page): Promise<number> =>
  page.evaluate(() => window.__session!.state.simTimeMs);

export function cameraZoom(page: Page): Promise<number> {
  return page.evaluate(() => window.__game!.scene.getScene('Restaurant').cameras.main.zoom);
}

/** Wheels out as far as the game allows: 2× in the tests' 1280×720 window, where 1× is too wide. */
export async function zoomRightOut(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 100);
  await expect.poll(() => cameraZoom(page)).toBe(2);
}

/** Presses at one point of the page, drags to another and releases. */
export async function drag(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

export function itemDepth(page: Page, id: number): Promise<number | undefined> {
  return page.evaluate(
    (i) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.itemDepth(i),
    id,
  );
}

/** The backrest drawn over whoever sits on a chair seen from behind: frame and depth. */
export function chairBackLook(page: Page, id: number) {
  return page.evaluate(
    (i) =>
      (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.chairBackLook(i) ??
      null,
    id,
  );
}

/** What an item's sprite shows: texture and frame. */
export function itemLook(page: Page, id: number) {
  return page.evaluate(
    (i) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.itemLook(i),
    id,
  );
}

/** Where a turn arrow round the selected item is on screen, or null when it is hidden. */
export function turnArrowScreenPos(
  page: Page,
  side: TurnSide,
): Promise<{ x: number; y: number } | null> {
  return page.evaluate(
    (s) =>
      (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.turnArrowToScreen(s),
    side,
  );
}

/** Presses at one tile, drags through the intermediate points and releases at another. */
export async function dragBetweenTiles(page: Page, from: Tile, to: Tile): Promise<void> {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const a = await tileScreenPos(page, from);
  const b = await tileScreenPos(page, to);
  await drag(page, { x: box.x + a.x, y: box.y + a.y }, { x: box.x + b.x, y: box.y + b.y });
}

/** The Edit sign on the shelf: pressed while in edit mode. */
export const editSign = (page: Page) => page.getByRole('button', { name: 'Edit' });

/** Switches to edit mode, where furniture can be selected and moved. */
export async function enterEditMode(page: Page): Promise<void> {
  await editSign(page).click();
  await expect(editSign(page)).toHaveAttribute('aria-pressed', 'true');
}

/** Presses the Edit sign again, which ends edit mode. */
export async function leaveEditMode(page: Page): Promise<void> {
  await editSign(page).click();
  await expect(editSign(page)).toHaveAttribute('aria-pressed', 'false');
}

/** The jar on the shelf; its name is the level and XP, such as "Level 2, 0 of 160 XP". */
export const jar = (page: Page) => page.getByRole('img', { name: /^Level/ });
/** The coins on the shelf; their name is the whole total, such as "1,250 coins". */
export const coinStack = (page: Page) => page.getByRole('img', { name: /coins$/ });

// --- Reading game state ---

export function items(page: Page): Promise<PlacedItem[]> {
  return page.evaluate(() => window.__session!.state.items);
}

export async function itemOfKind<K extends ItemKind>(page: Page, kind: K): Promise<ItemOf<K>> {
  const found = (await items(page)).find((i): i is ItemOf<K> => i.kind === kind);
  if (!found) throw new Error(`no ${kind}`);
  return found;
}

export async function itemOnTile(
  page: Page,
  col: number,
  row: number,
): Promise<PlacedItem | undefined> {
  return (await items(page)).find((i) => i.tile.col === col && i.tile.row === row);
}

export function coins(page: Page): Promise<number> {
  return page.evaluate(() => window.__session!.state.coins);
}

export function workers(page: Page): Promise<Worker[]> {
  return page.evaluate(() => window.__session!.state.workers);
}

export function customers(page: Page): Promise<Customer[]> {
  return page.evaluate(() => window.__session!.state.customers);
}

/** Makes the zombies in the diner Plain Mortys: some of the others have taller frames. */
export const makePlain = (page: Page): Promise<void> =>
  page.evaluate(() => {
    for (const zombie of window.__session!.state.customers) zombie.look = 'zombie';
  });

/** One animation frame of trackFirstCustomer. */
export interface CustomerFrame {
  simMs: number;
  pos: Tile;
  chairId: number | null;
  stage: Customer['stage'];
  anim: string | null;
  /** The frame of that animation shown. */
  frame: string | number | null;
}

/**
 * Records the first customer every animation frame (sim time, position, chair, stage and the
 * animation and frame drawn) until it sits down or leaves; resolves with the whole record.
 */
export function trackFirstCustomer(page: Page): Promise<CustomerFrame[]> {
  return page.evaluate(
    () =>
      new Promise<CustomerFrame[]>((resolve) => {
        const session = window.__session!;
        const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
        const zombie = session.state.customers[0]!;
        const seen: CustomerFrame[] = [];
        const look = () => {
          seen.push({
            simMs: session.state.simTimeMs,
            pos: { ...zombie.pos },
            chairId: zombie.chairId,
            stage: zombie.stage,
            anim: scene.probe.customerLook(zombie.id)?.anim ?? null,
            frame: scene.probe.customerLook(zombie.id)?.frame ?? null,
          });
          if (zombie.stage === 'arriving') requestAnimationFrame(look);
          else resolve(seen);
        };
        look();
      }),
  );
}

/**
 * A screenshot of the area around a tile, big enough for a standing figure (taller with `height`,
 * for what is drawn over a head).
 */
export async function shotAround(
  page: Page,
  tile: Tile,
  path: string,
  height = 200,
): Promise<void> {
  const p = await tileScreenPos(page, tile);
  await page.screenshot({ path, clip: { x: p.x - 120, y: p.y + 50 - height, width: 240, height } });
}

/** The walls, then the trees by the diner, as drawn: sprite (texture), frame and depth. */
export function backdropLooks(page: Page) {
  return page.evaluate(() =>
    (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.backdropLooks(),
  );
}

/** The first customer's tile, stage and drawn depth, in one snapshot (null if there is none). */
export function firstCustomerDepth(page: Page) {
  return page.evaluate(() => {
    const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
    const customer = window.__session!.state.customers[0];
    const depth = customer && scene.probe.customerLook(customer.id)?.depth;
    return customer && depth !== undefined
      ? { pos: customer.pos, stage: customer.stage, depth }
      : null;
  });
}

/** What is drawn on top of an item: texture and frame, or null if nothing. */
export function propLook(page: Page, itemId: number) {
  return page.evaluate(
    (id) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.propLook(id),
    itemId,
  );
}

/** What is on an item: how many pictures it is drawn with (a pile has several) and the ×N over it. */
export function propPile(page: Page, itemId: number) {
  return page.evaluate(
    (id) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.propPile(id),
    itemId,
  );
}

/** How many pictures the first worker's load is drawn with. */
export const carriedParts = (page: Page) =>
  page.evaluate(() =>
    (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.carriedParts(
      window.__session!.state.workers[0]!.id,
    ),
  );

/** Pictures the first worker and what is near it. */
export async function shotOfWorker(page: Page, path: string): Promise<void> {
  const { pos } = (await workers(page))[0]!;
  await shotAround(page, nearestTile(pos), path);
}

/** A zombie's order bubble: the dish in it and the bubble's top and bottom on screen, or null. */
export function orderBubble(page: Page, customerId: number) {
  return page.evaluate(
    (id) =>
      (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.orderBubble(id) ??
      null,
    customerId,
  );
}

/** How many coins of a High Roller's burst are in the air. */
export function coinsFlying(page: Page): Promise<number> {
  return page.evaluate(() =>
    (window.__game!.scene.getScene('Restaurant') as RestaurantScene).probe.coinsFlying(),
  );
}

/**
 * Waits for a High Roller's burst and stops the game partway through it (`__game.loop.wake()` goes
 * on), so it can be pictured however slow the machine is. Returns how many coins are in the air.
 */
export function freezeMidBurst(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
        const PARTWAY_MS = 350;
        let flownMs = 0;
        const step = (_time: number, deltaMs: number) => {
          if (scene.probe.coinsFlying() === 0) return;
          flownMs += deltaMs;
          if (flownMs < PARTWAY_MS) return;
          scene.events.off('postupdate', step);
          window.__game!.events.once('postrender', () => {
            window.__game!.loop.sleep();
            resolve(scene.probe.coinsFlying());
          });
        };
        scene.events.on('postupdate', step);
      }),
  );
}

/** Puts `servings` of Brain Burger straight onto the counter. */
export async function stockCounter(page: Page, servings: number): Promise<void> {
  const { id } = await itemOfKind(page, 'counter');
  await page.evaluate(
    ([counterId, n]) => {
      const counter = window.__session!.state.items.find((i) => i.id === counterId);
      if (counter?.kind === 'counter') counter.dish = { recipeId: 'brainBurger', servings: n };
    },
    [id, servings] as const,
  );
}

/** Stops zombies coming in on their own, for tests about workers alone. */
export async function noArrivals(page: Page): Promise<void> {
  await page.evaluate(() => (window.__session!.state.nextArrivalMs = Number.MAX_SAFE_INTEGER));
}

/** The button is on the screen, big enough for a finger, with nothing over it. */
export async function expectPressable(button: Locator, ratio = 0.95): Promise<void> {
  await expect(button).toBeInViewport({ ratio });
  const box = (await button.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38);
  if (await button.isEnabled()) await button.click({ trial: true });
}
export async function expectAllPressable(dialog: Locator): Promise<void> {
  for (const button of await dialog.getByRole('button').all()) await expectPressable(button);
}

/** The cookbook: the bookcase, or a book open in front of it. */
export const cookbook = (page: Page) => page.getByRole('dialog', { name: 'Cookbook' });

/** A known recipe's row in the open cookbook. (A locked one's challenge may name it too.) */
export const cookbookRecipe = (page: Page, name: string) =>
  cookbook(page).locator('.cookbook-recipe', { hasText: new RegExp(`^${name}\\.`) });

/** Opens the book on the stand once it is there (the Grill comes out by itself). */
export async function openBook(page: Page, name = 'The Graveyard Grill'): Promise<void> {
  await cookbook(page)
    .getByRole('button', { name: `Cook from ${name}` })
    .click();
  await expect(cookbook(page).locator('.cookbook-recipe').first()).toBeAttached();
}

/** Taps the stove on `tile`, opens the Grill and cooks `recipe` there. */
export async function cookAt(page: Page, tile: Tile, recipe = 'Brain Burger'): Promise<void> {
  await clickTile(page, tile);
  await openBook(page);
  await cookbookRecipe(page, recipe).getByRole('button', { name: /^Cook/ }).click();
}

/** Marks a secret dish found, as the Wandering Chef does when it brings one (V8). */
export function findSecretDish(page: Page, id: SecretDishId): Promise<void> {
  return page.evaluate((dish) => {
    const { discoveredDishes } = window.__session!.state;
    if (!discoveredDishes.includes(dish)) discoveredDishes.push(dish);
  }, id);
}

export const shop = (page: Page) => page.getByRole('dialog', { name: 'Shop' });
/** A button in the shop, by what it says or by its id on the picture. */
export const inShop = (page: Page, name: string | RegExp) =>
  shop(page).getByRole('button', { name });

/** Opens the shop and waits until you are through its doors. */
export async function openShop(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Shop', exact: true }).click();
  await expect(inShop(page, 'Catalogue')).toBeVisible();
}

/** The quest board that Digby's hat opens. */
export const quests = (page: Page) => page.getByRole('dialog', { name: 'Quests' });
export const inQuests = (page: Page, name: string | RegExp) =>
  quests(page).getByRole('button', { name });

/** Opens the quest board and waits until it is in its place. */
export async function openQuests(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Quests/ }).click();
  await expect(inQuests(page, 'Close')).toBeVisible();
}

/** The zombie scrapbook that the jar opens. */
export const guests = (page: Page) => page.getByRole('dialog', { name: 'Guests' });
export const inGuests = (page: Page, name: string | RegExp) =>
  guests(page).getByRole('button', { name, exact: typeof name === 'string' });

/** Opens the scrapbook and waits until it lies open. */
export async function openGuests(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Guests/ }).click();
  await expect(inGuests(page, 'Close')).toBeVisible();
}

/** Presses a dev cheat, even under a window that covers it. */
export const cheat = (
  page: Page,
  name: 'Level up' | '+100 coins' | 'Meet everyone' | 'Finish quests',
) => page.getByRole('button', { name }).dispatchEvent('click');
