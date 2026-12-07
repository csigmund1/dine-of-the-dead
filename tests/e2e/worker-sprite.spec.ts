import { expect, test, type Page } from '@playwright/test';
import {
  cameraZoom,
  clickTile,
  startGame,
  tileScreenPos,
  workerFootPerFrame,
  workerLook,
} from './helpers';

const look = (page: Page) => workerLook(page);

/** A screenshot of the area around a tile, big enough for a standing figure. */
async function shotAround(page: Page, tile: { col: number; row: number }, path: string) {
  const p = await tileScreenPos(page, tile);
  await page.screenshot({ path, clip: { x: p.x - 120, y: p.y - 150, width: 240, height: 200 } });
}

test('the worker is drawn with its real sprite: standing, walking and fidgeting', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=2');

  // Standing at the start tile: the still idle, feet on the tile centre, about 44 px tall.
  const standing = await look(page);
  expect(standing.anim).toMatch(/^worker:idle-(se|ne)$/);
  const tile = await tileScreenPos(page, { col: 2, row: 2 });
  const zoom = await cameraZoom(page);
  // The frame's bottom edge is 2 px (frame 48, anchor 46) below the feet.
  expect(standing.bottom.y).toBeCloseTo(tile.y + 2 * zoom, 0);
  expect(standing.bottom.x).toBeCloseTo(tile.x, 0);
  expect(standing.bottom.y - standing.top.y).toBeCloseTo(48 * zoom, 0);
  await page.screenshot({ path: 'test-results/worker-sprite-game.png' });
  await shotAround(page, { col: 2, row: 2 }, 'test-results/worker-sprite-idle.png');

  // Walking toward the viewer: the SE walk, down-left mirrored.
  await clickTile(page, { col: 2, row: 5 });
  // +row is down-left: SE mirrored. Checked together, since a step around someone may face elsewhere.
  await expect
    .poll(async () => {
      const { anim, flipX } = await look(page);
      return { anim, flipX };
    })
    .toEqual({ anim: 'worker:walk-se', flipX: true });
  await page.waitForTimeout(300);
  await shotAround(page, { col: 2, row: 4 }, 'test-results/worker-sprite-walk.png');

  // Arrived: standing still again, then a fidget within the longest gap, then idle once more.
  await expect.poll(async () => (await look(page)).anim, { timeout: 5000 }).toBe('worker:idle-se');
  await expect
    .poll(async () => (await look(page)).anim, { timeout: 10_000, intervals: [50] })
    .toBe('worker:fidget-se');
  await expect.poll(async () => (await look(page)).anim, { timeout: 3000 }).toBe('worker:idle-se');
  expect(errors).toEqual([]);
});

test('the worker walking away from the viewer uses the NE walk', async ({ page }) => {
  await startGame(page, '?dev&speed=2');
  await clickTile(page, { col: 2, row: 0 }); // -row is up-right: NE as drawn
  await expect
    .poll(async () => {
      const { anim, flipX } = await look(page);
      return { anim, flipX };
    })
    .toEqual({ anim: 'worker:walk-ne', flipX: false });
  await page.waitForTimeout(300);
  await shotAround(page, { col: 2, row: 1 }, 'test-results/worker-sprite-walk-ne.png');
});

test('the worker glides every frame between sim ticks instead of jumping', async ({ page }) => {
  await startGame(page, '?dev');
  await clickTile(page, { col: 2, row: 5 }); // 3 tiles: 1.5 s of walking
  await expect.poll(async () => (await workerLook(page)).anim).toBe('worker:walk-se');
  const ys = await workerFootPerFrame(page, 20);
  const steps = ys.slice(1).map((y, i) => y - ys[i]!);
  // Sim ticks come every 100 ms (6 frames); drawn straight from the sim, 5 of 6 steps would be 0.
  expect(steps.every((step) => step > 0)).toBe(true);
});
