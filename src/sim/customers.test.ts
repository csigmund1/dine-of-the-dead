import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import {
  ARRIVAL_GAP_MS,
  customerChair,
  DOOR_PAUSE_MS,
  exitTile,
  isPausingAtTheDoor,
  PATIENCE_MS,
  type Customer,
} from './customers';
import { unclaimedDishes } from './orders';
import { DOOR_TILE, nearestTile, sameTile, type Tile } from './grid';
import { moveItem, turnItem } from './items';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { isSidewalk, OUTSIDE_DOOR, streetEnds } from './street';
import { itemOfKind, oneSeat, placeAnyway, runUntil, stockBrainBites, ticksFor } from './testUtils';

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

/** Runs until the zombie has walked in and is standing on the door tile. */
const reachDoor = (state: GameState, zombie: Customer): number =>
  runUntil(state, () => sameTile(zombie.pos, DOOR_TILE) && zombie.path.length === 0);

/** Runs until the zombie has picked its chair at the door. */
const pickChair = (state: GameState, zombie: Customer): number =>
  runUntil(state, () => zombie.chairId !== null);

/**
 * Ticks through the door pause up to its last tick (the tick it arrived on counts), checking that
 * the zombie stands on the door tile all along with no chair yet.
 */
function standThroughThePause(state: GameState, zombie: Customer): void {
  for (let t = 1; t < ticksFor(DOOR_PAUSE_MS); t++) {
    tick(state);
    expect(zombie.pos).toEqual(DOOR_TILE);
    expect(zombie.chairId).toBeNull();
    expect(zombie.stage).toBe('arriving');
    expect(isPausingAtTheDoor(zombie)).toBe(true);
  }
}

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
    expect(Object.values(streetEnds(state.floorSize))).toContainEqual(nearestTile(zombie.pos));
  });

  it('holds a seat from the sidewalk but picks its chair only once through the door', () => {
    const state = oneSeat(stocked(50));
    tick(state);
    const zombie = first(state);
    expect(zombie.chairId).toBeNull();
    expect(zombie.path.at(-1)).toEqual(DOOR_TILE); // it walks to the door, not to a chair
    // Its seat is held in the count: no second zombie sets off for the one chair meanwhile.
    reachDoor(state, zombie);
    expect(zombie.chairId).toBeNull();
    expect(state.customers).toHaveLength(1);
  });

  it('stands still just inside the door for DOOR_PAUSE_MS, then picks a chair and walks to it', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    reachDoor(state, zombie);
    expect(zombie.facing).toBe('colPlus'); // into the room
    // The tick it arrived on counts; it picks on the last tick of the pause and walks on after it.
    standThroughThePause(state, zombie);
    tick(state);
    expect(zombie.pos).toEqual(DOOR_TILE);
    expect(zombie.chairId).toBe(itemOfKind(state, 'chair').id);
    expect(isPausingAtTheDoor(zombie)).toBe(false); // its pause is over: it walks on
    tick(state);
    expect(zombie.pos).not.toEqual(DOOR_TILE);
    runUntil(state, seated(state));
    expect(zombie.pos).toEqual(itemOfKind(state, 'chair').tile);
  });

  it('is pausing at the door only while it stands there with no chair', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    expect(isPausingAtTheDoor(zombie)).toBe(false); // on the sidewalk
    reachDoor(state, zombie);
    expect(isPausingAtTheDoor(zombie)).toBe(true);
    pickChair(state, zombie);
    expect(isPausingAtTheDoor(zombie)).toBe(false);
    runUntil(state, seated(state));
    expect(isPausingAtTheDoor(zombie)).toBe(false);
  });

  it('picks its chair at random among the free ones', () => {
    const picked = new Set<number | null>();
    for (let seed = 1; seed <= 8; seed++) {
      const state = stocked(1, seed);
      tick(state);
      const zombie = first(state);
      pickChair(state, zombie);
      picked.add(zombie.chairId);
    }
    expect(picked.size).toBe(2);
  });

  it('is never overbooked: one free chair lets only one zombie set off', () => {
    const state = oneSeat(stocked(50));
    // Many chances to come in (a retry every second, a gap of at most 16 s) while it walks in.
    runTicks(state, ticksFor(40_000));
    expect(state.customers).toHaveLength(1);
    expect(first(state).stage).toBe('waiting');
  });

  it('two free chairs: two zombies set off, and each picks its own chair', () => {
    const state = stocked(50);
    runTicks(state, ticksFor(60_000));
    const present = state.customers.filter((c) => c.stage !== 'leaving');
    expect(present).toHaveLength(2);
    expect(present.every((c) => c.stage === 'waiting')).toBe(true);
    expect(new Set(present.map((c) => c.chairId)).size).toBe(2);
  });

  it('if its seat is gone when it reaches the door, it waits there, then leaves without paying', () => {
    const state = oneSeat(stocked(1));
    tick(state);
    const zombie = first(state);
    const coins = state.coins;
    expect(unclaimedDishes(state)).toEqual([]); // its order holds the one serving
    itemOfKind(state, 'table').dirtyPlates = 1; // the only seat is no longer free
    const ticks = reachDoor(state, zombie);
    expect(ticks).toBeGreaterThan(ticksFor(20_000)); // it walked the whole sidewalk in
    standThroughThePause(state, zombie);
    tick(state);
    expect(zombie.stage).toBe('leaving');
    expect(isPausingAtTheDoor(zombie)).toBe(false);
    expect(zombie.chairId).toBeNull();
    expect(unclaimedDishes(state)).toEqual(['brainBurger']); // its serving is free again
    const tiles = trackTiles(state, zombie, () => !state.customers.includes(zombie));
    expect(tiles[1]).toEqual(OUTSIDE_DOOR); // turned round and out
    expect(tiles.at(-1)).toEqual(exitTile(state, zombie));
    expect(state.coins).toBe(coins);
  });

  it('walks to its chair and sits facing the table', () => {
    const state = stocked();
    runUntil(state, seated(state));
    const zombie = first(state);
    expect(zombie.pos).toEqual(customerChair(state, zombie)!.tile);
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
    pickChair(state, zombie);
    const chair = customerChair(state, zombie)!;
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
    const next = state.customers.find((c) => c !== zombie)!;
    pickChair(state, next);
    expect(next.chairId).toBe(zombie.chairId);
    expect(next.order).toBe('brainBurger');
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

  it('turns round at the door if the only chair goes while it is outside', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    const chair = itemOfKind(state, 'chair');
    state.items = state.items.filter((i) => i !== chair);
    const tiles = trackTiles(state, zombie, () => !state.customers.includes(zombie));
    const door = tiles.findIndex((t) => sameTile(t, DOOR_TILE));
    const inside = tiles.filter((t) => !isSidewalk(t));
    expect(inside).toHaveLength(1); // no further in than the door
    expect(sameTile(inside[0]!, DOOR_TILE)).toBe(true);
    expect(tiles[door + 1]).toEqual(OUTSIDE_DOOR);
    expect(tiles.at(-1)).toEqual(exitTile(state, zombie));
  });

  it('leaves its chair if the chair goes after it picked it', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    pickChair(state, zombie);
    state.items = state.items.filter((i) => i.id !== zombie.chairId);
    tick(state);
    expect(zombie.stage).toBe('leaving');
  });

  it('comes in through the door to a chair moved while it is still outside', () => {
    const state = oneSeat(stocked());
    tick(state);
    const zombie = first(state);
    const chair = itemOfKind(state, 'chair');
    expect(moveItem(state, chair.id, { col: 2, row: 3 })).toBe(true);
    expect(turnItem(state, chair.id, 'counterclockwise')).toBe(true);
    const tiles = trackTiles(state, zombie, seated(state));
    expect(zombie.pos).toEqual({ col: 2, row: 3 });
    expect(onlyThroughTheDoor(tiles)).toBe(true);
  });
});
