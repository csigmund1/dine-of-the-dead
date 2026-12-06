import { expect, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import type { Tile } from '../../src/sim/grid';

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
    () => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).selectedTile,
  );
}

export function clickTile(page: Page, tile: Tile): Promise<void> {
  return tileScreenPos(page, tile).then((position) =>
    page.locator('#game canvas').click({ position }),
  );
}

export function selectedItemId(page: Page): Promise<number | null> {
  return page.evaluate(
    () => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).selectedItemId,
  );
}

export function itemDepth(page: Page, id: number): Promise<number | undefined> {
  return page.evaluate(
    (i) => (window.__game!.scene.getScene('Restaurant') as RestaurantScene).itemDepth(i),
    id,
  );
}
