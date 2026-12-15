import { expect, test } from '@playwright/test';
import { wallDepth, wallSegments } from '../../src/game/backdrop';
import { acrossTheRoad, backdropProps } from '../../src/game/graveyard';
import { DOOR_TILE, nearestTile } from '../../src/sim/grid';
import { OUTSIDE_DOOR, sidewalkPath } from '../../src/sim/street';
import {
  backdropLooks,
  firstCustomerDepth,
  shotAround,
  startGame,
  stockCounter,
  zoomRightOut,
} from './helpers';

type CustomerDepth = Awaited<ReturnType<typeof firstCustomerDepth>>;

test('the diner stands on the graveyard street: walls, fence, graves, lamps and trees', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev');
  // The graveyard is drawn into the ground; the walls and the trees by the diner stand.
  const planned = [...wallSegments(6), ...backdropProps(6).filter((p) => !acrossTheRoad(p))];
  expect(await backdropLooks(page)).toEqual(
    planned.map(({ sprite, frame, depth }) => ({ texture: sprite, frame, depth })),
  );
  await page.screenshot({ path: 'test-results/backdrop.png' });
  await zoomRightOut(page);
  await page.screenshot({ path: 'test-results/backdrop-wide.png' });
  expect(errors).toEqual([]);
});

/** A sidewalk tile just past the diner's NE corner. */
const UP_THE_STREET = { col: OUTSIDE_DOOR.col, row: -2 };

test('a zombie on the sidewalk is behind the shopfront, then in front of it once inside', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev&speed=2');
  await page.evaluate(() => (window.__session!.state.workers = [])); // it stays seated
  await stockCounter(page, 1);
  const behindWall = (row: number) => wallDepth({ col: 0, row });
  // Put it just up the street from the diner, so it passes the windows on its way to the door.
  await expect.poll(async () => (await firstCustomerDepth(page)) !== null).toBe(true);
  await page.evaluate(
    ({ start, walk, door }) => {
      const zombie = window.__session!.state.customers[0]!;
      const atDoor = zombie.path.findIndex((t) => t.col === door.col && t.row === door.row);
      zombie.pos = start;
      zombie.path = [...walk, ...zombie.path.slice(atDoor + 1)];
    },
    {
      start: UP_THE_STREET,
      walk: sidewalkPath(UP_THE_STREET, OUTSIDE_DOOR),
      door: OUTSIDE_DOOR,
    },
  );

  // Outside, beside the windows (rows 0–4): behind the wall segment there.
  const besideShopfront = (z: CustomerDepth) =>
    z !== null &&
    z.pos.col === OUTSIDE_DOOR.col &&
    nearestTile(z.pos).row >= 0 &&
    nearestTile(z.pos).row < OUTSIDE_DOOR.row;
  let outside: CustomerDepth = null;
  await expect
    .poll(async () => besideShopfront((outside = await firstCustomerDepth(page))), {
      timeout: 30_000,
      intervals: [100],
    })
    .toBe(true);
  const { pos, depth } = outside!;
  expect(depth).toBeLessThan(behindWall(nearestTile(pos).row));
  await shotAround(page, nearestTile(pos), 'test-results/backdrop-window.png');

  // Inside: in front of the shopfront.
  let inside: CustomerDepth = null;
  await expect
    .poll(async () => ((inside = await firstCustomerDepth(page))?.pos.col ?? 0) >= 1, {
      timeout: 30_000,
      intervals: [100],
    })
    .toBe(true);
  expect(inside!.depth).toBeGreaterThan(
    behindWall(Math.min(OUTSIDE_DOOR.row, nearestTile(inside!.pos).row)),
  );
  expect(errors).toEqual([]);
});

test('a zombie steps through the doorway over its far jamb and under its near one', async ({
  page,
}) => {
  const errors = await startGame(page, '?dev');
  await stockCounter(page, 1);
  await expect.poll(async () => (await firstCustomerDepth(page)) !== null).toBe(true);
  // Time all but stopped, the zombie half-way through.
  await page.evaluate((door) => {
    const { state, clock } = window.__session!;
    clock.timeScale = 1e-6;
    const zombie = state.customers[0]!;
    zombie.pos = { col: door.col - 0.5, row: door.row };
    zombie.path = [door];
    zombie.facing = 'colPlus';
  }, DOOR_TILE);
  await expect.poll(async () => (await firstCustomerDepth(page))!.depth).toBeGreaterThan(0);
  const { depth } = (await firstCustomerDepth(page))!;
  const door = (await backdropLooks(page)).filter((p) => p.frame?.startsWith('door'));
  expect(door.map((p) => p.frame)).toEqual(['door-0', 'door-front-0']);
  expect(depth).toBeGreaterThan(door[0]!.depth);
  expect(depth).toBeLessThan(door[1]!.depth);
  await shotAround(page, DOOR_TILE, 'test-results/backdrop-doorway.png');
  expect(errors).toEqual([]);
});
