import { expect, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import type { Customer } from '../../src/sim/customers';
import type { Direction, Tile } from '../../src/sim/grid';
import type { Worker } from '../../src/sim/workers';
import type { ItemKind, ItemOf, PlacedItem } from '../../src/sim/items';

/** Opens the game and waits for the restaurant scene. Returns a list that collects page errors. */
export async function startGame(page: Page, query = '?dev'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`/${query}`);
  await expect(page.locator('#game canvas')).toBeVisible();
  await waitForScene(page);
  return errors;
}

export function waitForScene(page: Page): Promise<unknown> {
  return page.waitForFunction(() => window.__game?.scene.isActive('Restaurant'));
}

export function tileScreenPos(page: Page, tile: Tile): Promise<{ x: number; y: number }> {
  return page.evaluate(
    (t) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).tileToScreen(t),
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
    return scene.workerLook(window.__session!.state.workers[i]!.id)!;
  }, index);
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
          out.push(scene.workerLook(id)!.bottom.y);
          if (out.length < count) requestAnimationFrame(sample);
          else resolve(out);
        };
        requestAnimationFrame(sample);
      }),
    frames,
  );
}

export function cameraZoom(page: Page): Promise<number> {
  return page.evaluate(() => window.__game!.scene.getScene('Restaurant').cameras.main.zoom);
}

export function itemDepth(page: Page, id: number): Promise<number | undefined> {
  return page.evaluate(
    (i) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).itemDepth(i),
    id,
  );
}

/** What an item's sprite shows: texture and frame. */
export function itemLook(page: Page, id: number) {
  return page.evaluate(
    (i) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).itemLook(i),
    id,
  );
}

export function arrowScreenPos(
  page: Page,
  dir: Direction,
): Promise<{ x: number; y: number } | null> {
  return page.evaluate(
    (d) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).arrowToScreen(d),
    dir,
  );
}

/** Where the turn arrow above the selected item is on screen, or null when it is hidden. */
export function turnArrowScreenPos(page: Page): Promise<{ x: number; y: number } | null> {
  return page.evaluate(() =>
    (window.__game!.scene.getScene('Restaurant') as RestaurantScene).turnArrowToScreen(),
  );
}

/** Presses at one tile, drags through the intermediate points and releases at another. */
export async function dragBetweenTiles(page: Page, from: Tile, to: Tile): Promise<void> {
  const box = (await page.locator('#game canvas').boundingBox())!;
  const a = await tileScreenPos(page, from);
  const b = await tileScreenPos(page, to);
  await page.mouse.move(box.x + a.x, box.y + a.y);
  await page.mouse.down();
  await page.mouse.move(box.x + b.x, box.y + b.y, { steps: 8 });
  await page.mouse.up();
}

/** Switches to edit mode, where furniture can be selected and moved. */
export async function enterEditMode(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
}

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

/** A screenshot of the area around a tile, big enough for a standing figure. */
export async function shotAround(page: Page, tile: Tile, path: string): Promise<void> {
  const p = await tileScreenPos(page, tile);
  await page.screenshot({ path, clip: { x: p.x - 120, y: p.y - 150, width: 240, height: 200 } });
}

/** Stops zombies coming in on their own, for tests about workers alone. */
export async function noArrivals(page: Page): Promise<void> {
  await page.evaluate(() => (window.__session!.state.nextArrivalMs = Number.MAX_SAFE_INTEGER));
}
