import { expect, test } from '@playwright/test';
import { ZOMBIE_SPRITES } from '../../src/game/pose';
import { COMMON_LOOKS } from '../../src/sim/looks';
import { nearestTile, type Tile } from '../../src/sim/grid';
import { OUTSIDE_DOOR } from '../../src/sim/street';
import {
  cameraZoom,
  chairBackLook,
  customerLook,
  customers,
  customerSprites,
  itemDepth,
  items,
  makePlain,
  shotAround,
  soundWaves,
  startGame,
  stockCounter,
  tileScreenPos,
} from './helpers';

/** Beside the diner or in it, so on screen. */
const besideDiner = (pos: Tile) =>
  pos.col >= OUTSIDE_DOOR.col && nearestTile(pos).row >= 0 && nearestTile(pos).row <= 5;

test('a zombie walks in, sits on its chair behind the backrest, its back to us, and eats', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4');
  // The worker waits until the zombie has been seen in its chair: it can serve faster than we look.
  const staff = await page.evaluateHandle(() => window.__session!.state.workers.splice(0));
  await stockCounter(page, 1);

  // Walking in with its real sprite (its look's), once it is beside the diner and on screen.
  await expect.poll(async () => (await customers(page)).length, { timeout: 15_000 }).toBe(1);
  await makePlain(page); // its frame is measured
  await expect
    .poll(
      async () => {
        const [zombie] = await customers(page);
        return zombie && besideDiner(zombie.pos) ? (await customerLook(page))?.anim : undefined;
      },
      { timeout: 15_000, intervals: [50] },
    )
    .toMatch(/:walk-(se|ne)$/);
  const [walking] = await customers(page);
  const look = walking!.look;
  await shotAround(page, nearestTile(walking!.pos), 'test-results/zombie-sprite-walk.png');

  // Seated: the starting chairs face their tables up-right, so it shows its back (NE, unmirrored),
  // drawn over its chair's seat and under its backrest. Its feet are on the chair's tile.
  await expect
    .poll(async () => (await customers(page))[0]?.stage, { timeout: 15_000 })
    .toBe('waiting');
  await expect.poll(async () => (await customerLook(page))?.anim).toBe(`${look}:sit-ne`);
  const [zombie] = await customers(page);
  const chair = (await items(page)).find((i) => i.id === zombie!.chairId)!;
  const seated = (await customerLook(page))!;
  expect(seated.flipX).toBe(false);
  expect(seated.depth).toBeGreaterThan((await itemDepth(page, chair.id))!);
  const back = (await chairBackLook(page, chair.id))!;
  expect(back).toMatchObject({ texture: 'chair-back', frame: 'chair-back-grimy-ne-0' });
  expect(back.depth).toBeGreaterThan(seated.depth);
  const tile = await tileScreenPos(page, chair.tile);
  const zoom = await cameraZoom(page);
  // The frame (52 px tall, anchor at 50) ends 2 px below the feet.
  expect(seated.bottom.y).toBeCloseTo(tile.y + 2 * zoom, 0);
  expect(seated.bottom.x).toBeCloseTo(tile.x, 0);
  await shotAround(page, chair.tile, 'test-results/zombie-sprite-sit-ne.png');

  // Served: it eats, looping, until it pays and gets up.
  await staff.evaluate((workers) => window.__session!.state.workers.push(...workers));
  await expect
    .poll(async () => (await customerLook(page))?.anim, { timeout: 20_000 })
    .toBe(`${look}:eat-ne`);
  await page.waitForTimeout(500);
  await shotAround(page, chair.tile, 'test-results/zombie-sprite-eat-ne.png');
  expect(errors).toEqual([]);
});

test('a zombie facing the viewer sits in front of its chair', async ({ page }) => {
  const errors = await startGame(page, '?dev&speed=4');
  // One chair, moved to the far side of its table and turned to face it (down-left: SE mirrored).
  await page.evaluate(() => {
    const state = window.__session!.state;
    state.workers = []; // nobody serves: it stays seated, waiting
    const [first, second] = state.items.filter((i) => i.kind === 'chair');
    state.items = state.items.filter((i) => i !== second);
    first!.tile = { col: 1, row: 2 };
    first!.facing = 'rowPlus';
  });
  await stockCounter(page, 1);

  await expect.poll(async () => (await customers(page)).length, { timeout: 15_000 }).toBe(1);
  const look = (await customers(page))[0]!.look;
  await expect
    .poll(async () => (await customerLook(page))?.anim, { timeout: 15_000 })
    .toBe(`${look}:sit-se`);
  const seated = (await customerLook(page))!;
  expect(seated.flipX).toBe(true);
  const chair = (await items(page)).find((i) => i.kind === 'chair')!;
  expect(seated.depth).toBeGreaterThan((await itemDepth(page, chair.id))!);
  expect(await chairBackLook(page, chair.id)).toBeNull();
  await shotAround(page, chair.tile, 'test-results/zombie-sprite-sit-se.png');
  await page.screenshot({ path: 'test-results/zombie-sprite-game.png' });
  expect(errors).toEqual([]);
});

test('each zombie is drawn as who it is', async ({ page }) => {
  const errors = await startGame(page, '?dev&preset=late&speed=8');
  await stockCounter(page, 70);
  const seen = new Set<string>();
  await expect
    .poll(
      async () => {
        for (const { sprite, ...zombie } of await customerSprites(page)) {
          if (!sprite) continue;
          expect(sprite).toBe(zombie.look);
          seen.add(sprite);
        }
        return [...seen];
      },
      { timeout: 25_000, intervals: [50] },
    )
    .toEqual(expect.arrayContaining([...COMMON_LOOKS]));
  await page.screenshot({ path: 'test-results/zombie-sprite-looks-game.png' });
  expect(errors).toEqual([]);
});

for (const look of ZOMBIE_SPRITES) {
  test(`${look} walks in, sits and eats, seen from both sides`, async ({ page }) => {
    test.setTimeout(75_000); // two zombies come, sit and eat; slow when many tests run at once
    const errors = await startGame(page, `?dev&speed=8&look=${look}`);
    // Two chairs, so both views show: its back (NE), and facing the viewer (SE) across the table.
    await page.evaluate(() => {
      const [, second] = window.__session!.state.items.filter((i) => i.kind === 'chair');
      second!.tile = { col: 1, row: 2 };
      second!.facing = 'rowPlus';
    });
    await stockCounter(page, 30); // more zombies come, should one's short pose be missed

    const seen = new Set<string>();
    await expect
      .poll(
        async () => {
          const all = await customers(page);
          const chairs = await items(page);
          for (const [i, zombie] of all.entries()) {
            const anim = (await customerLook(page, i))?.anim;
            if (!anim || seen.has(anim) || !besideDiner(zombie.pos)) continue;
            const chair = chairs.find((item) => item.id === zombie.chairId);
            const tile = anim.includes('walk') || !chair ? nearestTile(zombie.pos) : chair.tile;
            seen.add(anim);
            expect((await soundWaves(page, i)) !== null).toBe(look === 'zombie-dj');
            const name = anim.replace(':', '-');
            await shotAround(page, tile, `test-results/${name}.png`);
          }
          return [...seen];
        },
        { timeout: 60_000, intervals: [50] },
      )
      .toEqual(
        expect.arrayContaining(
          ['walk-se', 'walk-ne', 'sit-se', 'sit-ne', 'eat-se', 'eat-ne'].map(
            (pose) => `${look}:${pose}`,
          ),
        ),
      );
    await page.screenshot({ path: `test-results/${look}-game.png` });
    expect(errors).toEqual([]);
  });
}

test('sound waves pulse out of the DJ, over him facing us and behind him facing away', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=4&look=zombie-dj');
  await stockCounter(page, 1);
  const seen = new Map<string, boolean>();
  await expect
    .poll(
      async () => {
        const [zombie] = await customers(page);
        const [waves, dj] = await Promise.all([soundWaves(page), customerLook(page)]);
        if (!zombie || !waves?.visible || !dj?.anim || !besideDiner(zombie.pos)) return seen.size;
        const view = waves.flipY ? 'ne' : 'se';
        if (!dj.anim.endsWith(view)) return seen.size; // turned between the two readings
        const key = `${view} ${waves.texture}`;
        if (!seen.has(key))
          await shotAround(
            page,
            nearestTile(zombie.pos),
            `test-results/dj-waves-${key.replace(' ', '-')}.png`,
          );
        seen.set(key, waves.flipX === dj.flipX && waves.overFigure === (view === 'se'));
        return seen.size;
      },
      { timeout: 30_000, intervals: [40] },
    )
    .toBeGreaterThanOrEqual(4);
  expect([...seen.values()].every(Boolean)).toBe(true);
  expect(errors).toEqual([]);
});
