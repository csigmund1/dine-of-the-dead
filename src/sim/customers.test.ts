import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { ARRIVAL_GAP_MS, exitTile, PATIENCE_MS, unclaimedDishes, type Customer } from './customers';
import { DOOR_TILE, nearestTile, sameTile, type Tile } from './grid';
import { moveItem, turnItem } from './items';
import { itemById } from './occupancy';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { isSidewalk, OUTSIDE_DOOR, streetEnds } from './street';
import { itemOfKind, oneSeat, runUntil, stockBrainBites, ticksFor, placeAnyway } from './testUtils';

/**
 * The starting restaurant with `servings` of Brain Burger on the counter and no workers, so no one
 * is ever served (serving is tested in serving.test.ts).
 */
function stocked(servings = 8, seed = 1): GameState {
  const state = createInitialState(seed);
  state.workers = [];
  stockBrainBites(state, servings);
  return state;
}

const first = (state: GameState): Customer => {
  const c = state.customers[0];
  if (!c) throw new Error('no customer');
  return c;
};

const seated = (state: GameState) => () => state.customers[0]?.stage === 'waiting';

/** Every tile a customer stands on, in order (a new entry each time it reaches another tile). */
function trackTiles(state: GameState, zombie: Customer, done: () => boolean): Tile[] {
  const seen: Tile[] = [nearestTile(zombie.pos)];
  runUntil(state, () => {
    const here = nearestTile(zombie.pos);
    if (!sameTile(here, seen.at(-1)!)) seen.push(here);
    return done();
  });
  return seen;
}

/** Whether every step between the sidewalk and the floor is the one between door and sidewalk. */
const onlyThroughTheDoor = (tiles: Tile[]): boolean =>
  tiles.every((t, i) => {
    const prev = tiles[i - 1];
    if (!prev || isSidewalk(prev) === isSidewalk(t)) return true;
    const step = [prev, t];
    return step.some((s) => sameTile(s, OUTSIDE_DOOR)) && step.some((s) => sameTile(s, DOOR_TILE));
  });

describe('customer arrival', () => {
  it('no one comes while the counters are empty', () => {
    const state = createInitialState();
    runTicks(state, ticksFor(60_000));
    expect(state.customers).toEqual([]);
  });

  it('a zombie turns up at an end of the street as soon as there is food and a free seat', () => {
    const state = stocked();
    tick(state);
    const zombie = first(state);
    expect(zombie.stage).toBe('arriving');
    expect(zombie.order).toBe('brainBurger');
    expect(itemById(state, zombie.chairId)?.kind).toBe('chair');
    expect(Object.values(streetEnds(state.floorSize))).toContainEqual(nearestTile(zombie.pos));
  });

  it('walks to its chair and sits facing the table', () => {
    const state = stocked();
    runUntil(state, seated(state));
    const zombie = first(state);
    expect(zombie.pos).toEqual(itemById(state, zombie.chairId)!.tile);
    expect(zombie.facing).toBe('rowMinus'); // both starting tables are behind their chairs
  });

  it('only sits on chairs that are beside a table', () => {
    const state = stocked();
    for (const table of state.items.filter((i) => i.kind === 'table')) {
      table.tile = { col: 5, row: table.tile.col === 1 ? 0 : 1 };
    }
    runTicks(state, ticksFor(30_000));
    expect(state.customers).toEqual([]);
  });

  it('never seats two zombies on one chair', () => {
    const state = stocked(50);
    runTicks(state, ticksFor(55_000));
    const present = state.customers.filter((c) => c.stage !== 'leaving');
    expect(present.length).toBe(2);
    expect(new Set(present.map((c) => c.chairId)).size).toBe(2);
  });

  it('never lets in more zombies than there are servings left', () => {
    const state = stocked(1);
    runTicks(state, ticksFor(50_000));
    expect(state.customers).toHaveLength(1);
    expect(unclaimedDishes(state)).toEqual([]);
  });

  it('waits a random gap between arrivals', () => {
    const state = stocked(50);
    runUntil(state, () => state.customers.length === 1);
    const firstAt = state.simTimeMs;
    runUntil(state, () => state.customers.length === 2, ticksFor(ARRIVAL_GAP_MS.max) + 1);
    const gap = state.simTimeMs - firstAt;
    expect(gap).toBeGreaterThanOrEqual(ARRIVAL_GAP_MS.min);
    expect(gap).toBeLessThanOrEqual(ARRIVAL_GAP_MS.max + TICK_MS);
  });

  it('does not come in when no seat can be reached from the door', () => {
    const state = stocked();
    placeAnyway(state, 'counter', { col: 0, row: 4 });
    placeAnyway(state, 'counter', { col: 1, row: 5 });
    runTicks(state, ticksFor(30_000));
    expect(state.customers).toEqual([]);
  });

  it('sits only on a chair that faces a table', () => {
    const state = oneSeat(stocked());
    const chair = itemOfKind(state, 'chair');
    chair.facing = 'rowPlus'; // its table is right behind it
    runTicks(state, ticksFor(60_000));
    expect(state.customers).toEqual([]);

    chair.facing = 'rowMinus'; // turned to face the table
    runUntil(state, seated(state));
    expect(first(state).chairId).toBe(chair.id);
    expect(first(state).facing).toBe('rowMinus');
  });

  it('follows its chair if the chair is moved while it walks over', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    const chair = itemById(state, zombie.chairId)!;
    expect(moveItem(state, chair.id, { col: 2, row: 3 })).toBe(true);
    expect(turnItem(state, chair.id, 'counterclockwise')).toBe(true); // to face the table again
    runUntil(state, seated(state));
    expect(zombie.pos).toEqual({ col: 2, row: 3 });
    expect(zombie.facing).toBe('colMinus'); // the table is now to its upper left
  });

  it('is deterministic for a given seed and varies between seeds', () => {
    const run = (seed: number): GameState => {
      const state = stocked(50, seed);
      runTicks(state, ticksFor(60_000));
      return state;
    };
    expect(run(5)).toEqual(run(5));
    const arrivals = new Set([1, 2, 3, 4, 5, 6].map((seed) => run(seed).nextArrivalMs));
    expect(arrivals.size).toBeGreaterThan(1);
  });
});

describe('customer patience', () => {
  it('waits up to its patience, then leaves through the door without paying', () => {
    const state = oneSeat(stocked(1));
    runUntil(state, seated(state));
    const zombie = first(state);
    const coins = state.coins;

    runTicks(state, ticksFor(PATIENCE_MS) - 1);
    expect(zombie.stage).toBe('waiting');
    tick(state);
    expect(zombie.stage).toBe('leaving');

    const tiles = trackTiles(state, zombie, () => !state.customers.includes(zombie));
    expect(tiles).toContainEqual(DOOR_TILE);
    expect(zombie.pos).toEqual(exitTile(state, zombie));
    expect(state.coins).toBe(coins);
  });

  it('frees its seat and its serving as soon as it gives up', () => {
    const state = oneSeat(stocked(1));
    runUntil(state, seated(state));
    const zombie = first(state);
    runTicks(state, ticksFor(PATIENCE_MS + ARRIVAL_GAP_MS.max));
    // The next zombie came in for the same chair and serving while the first walked out.
    const next = state.customers.find((c) => c !== zombie);
    expect(next?.chairId).toBe(zombie.chairId);
    expect(next?.order).toBe('brainBurger');
  });

  it('only counts time while seated', () => {
    const state = stocked();
    runUntil(state, () => state.customers.length > 0);
    runTicks(state, 3);
    expect(first(state).stage).toBe('arriving');
    expect(first(state).waitedMs).toBe(0);
  });
});

describe('the street', () => {
  it('walks along the sidewalk and in through the door to its chair', () => {
    const state = stocked();
    tick(state);
    const zombie = first(state);
    const tiles = trackTiles(state, zombie, seated(state));
    const door = tiles.findIndex((t) => sameTile(t, DOOR_TILE));
    expect(door).toBeGreaterThan(0);
    expect(tiles.slice(0, door).every(isSidewalk)).toBe(true);
    expect(tiles[door - 1]).toEqual(OUTSIDE_DOOR);
    expect(onlyThroughTheDoor(tiles)).toBe(true);
  });

  it('comes from both ends of the street', () => {
    const starts = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const state = stocked(1, seed);
      tick(state);
      starts.add(JSON.stringify(nearestTile(first(state).pos)));
    }
    const ends = streetEnds(createInitialState().floorSize);
    expect(starts).toEqual(new Set([JSON.stringify(ends.ne), JSON.stringify(ends.sw)]));
  });

  it('walks on to the new end of the street if the floor grows while it leaves', () => {
    const state = oneSeat(stocked(1));
    runUntil(state, seated(state));
    const zombie = first(state);
    zombie.id = 2; // leaves towards the SW end, which moves out
    zombie.stage = 'eating';
    zombie.eatingMs = 10_000;
    tick(state);
    expect(zombie.path.at(-1)).toEqual(streetEnds(state.floorSize).sw);
    state.floorSize += 2;
    runUntil(state, () => !state.customers.includes(zombie));
    expect(zombie.pos).toEqual(streetEnds(state.floorSize).sw);
  });

  it('after eating, walks out through the door and away along the sidewalk, then is gone', () => {
    const state = oneSeat(stocked(1));
    runUntil(state, seated(state));
    const zombie = first(state);
    zombie.stage = 'eating';
    zombie.eatingMs = 10_000; // done: pays and leaves on the next tick
    const tiles = trackTiles(state, zombie, () => !state.customers.includes(zombie));
    expect(tiles.at(-1)).toEqual(exitTile(state, zombie));
    expect(onlyThroughTheDoor(tiles)).toBe(true);
  });

  it('leaves along the sidewalk without coming in if its chair goes while it is outside', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    state.items = state.items.filter((i) => i.id !== zombie.chairId);
    const tiles = trackTiles(state, zombie, () => !state.customers.includes(zombie));
    expect(tiles.every(isSidewalk)).toBe(true);
    expect(tiles.at(-1)).toEqual(exitTile(state, zombie));
  });

  it('comes in through the door to a chair moved while it is still outside', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    const chair = itemById(state, zombie.chairId)!;
    expect(moveItem(state, chair.id, { col: 2, row: 3 })).toBe(true);
    expect(turnItem(state, chair.id, 'counterclockwise')).toBe(true);
    const tiles = trackTiles(state, zombie, seated(state));
    expect(zombie.pos).toEqual({ col: 2, row: 3 });
    expect(onlyThroughTheDoor(tiles)).toBe(true);
  });
});
