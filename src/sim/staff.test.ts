import { describe, expect, it } from 'vitest';
import { DOOR_TILE } from './grid';
import { placeItem } from './items';
import { startCooking } from './kitchen';
import { besideTile } from './occupancy';
import { createInitialState, runTicks, STARTING_COINS, tick, type GameState } from './state';
import {
  atLevel,
  firstWorker,
  hasStarted,
  noArrivals,
  runUntil,
  stockBrainBites,
  stoveOf,
  ticksFor,
} from './testUtils';
import { STAFF_SLOT_LEVELS } from './levels';
import {
  createWorker,
  HIRE_COSTS,
  hireCheck,
  hireCost,
  hireWorker,
  MAX_WORKERS,
  nextSlotLevel,
} from './workers';

/** A new game at the level where every worker slot is open. */
const fullyOpen = (): GameState => atLevel(createInitialState(), Math.max(...STAFF_SLOT_LEVELS));

describe('hiring', () => {
  it('a new worker costs coins and walks in at the door', () => {
    const state = atLevel(createInitialState(), 2);
    expect(hireCost(state)).toBe(HIRE_COSTS[0]);
    expect(hireWorker(state)).toBe('ok');
    expect(state.coins).toBe(STARTING_COINS - HIRE_COSTS[0]);
    expect(state.workers).toHaveLength(2);
    expect(state.workers[1]).toMatchObject({ id: 2, pos: DOOR_TILE, task: null });
  });

  it('each hire costs more, up to a full staff', () => {
    const state = fullyOpen();
    state.coins = 10_000;
    for (const cost of HIRE_COSTS) {
      expect(hireCost(state)).toBe(cost);
      expect(hireWorker(state)).toBe('ok');
    }
    expect(state.workers).toHaveLength(MAX_WORKERS);
    const before = structuredClone(state);
    expect(hireWorker(state)).toBe('staffFull');
    expect(state).toEqual(before);
  });

  it('new hires walk in off the door and never stand on top of each other', () => {
    const state = fullyOpen();
    noArrivals(state);
    state.coins = 10_000;
    while (hireWorker(state) === 'ok');
    runTicks(state, ticksFor(5_000));
    const tiles = state.workers.map((w) => `${w.pos.col},${w.pos.row}`);
    expect(new Set(tiles).size).toBe(MAX_WORKERS);
    expect(tiles).not.toContain(`${DOOR_TILE.col},${DOOR_TILE.row}`);
    expect(state.workers.every((w) => w.path.length === 0)).toBe(true);
  });

  it('refuses without enough coins and changes nothing', () => {
    const state = atLevel(createInitialState(), 2);
    state.coins = HIRE_COSTS[0] - 1;
    expect(hireCheck(state).result).toBe('notEnoughCoins');
    const before = structuredClone(state);
    expect(hireWorker(state)).toBe('notEnoughCoins');
    expect(state).toEqual(before);
  });

  it('worker slots open with the level', () => {
    const state = createInitialState();
    state.coins = 10_000;
    expect(nextSlotLevel(state)).toBe(2);
    expect(hireWorker(state)).toBe('needsLevel');
    expect(state.workers).toHaveLength(1);

    atLevel(state, 2);
    expect(hireWorker(state)).toBe('ok');
    expect(hireCheck(state).result).toBe('needsLevel'); // the 3rd waits for level 3
    expect(nextSlotLevel(state)).toBe(3);
    atLevel(state, 3);
    expect(hireWorker(state)).toBe('ok');
    atLevel(state, 4);
    expect(hireCheck(state).result).toBe('needsLevel'); // the 4th waits for level 5
    atLevel(state, 5);
    expect(hireWorker(state)).toBe('ok');
    expect(nextSlotLevel(state)).toBeNull();
    expect(hireCheck(state).result).toBe('staffFull');
  });
});

/** The starting restaurant, no zombies, with a second worker standing at (col, row). */
function twoWorkers(col: number, row: number): GameState {
  const state = createInitialState();
  noArrivals(state);
  state.workers.push(createWorker(2, { col, row }));
  return state;
}

describe('several workers', () => {
  it('the worker nearest a job takes it', () => {
    const state = twoWorkers(0, 1); // right beside the stove at (1,0)
    startCooking(state, stoveOf(state).id, 'brainBites', 3000);
    tick(state);
    expect(state.workers[1]!.task).toEqual({ kind: 'cook', stationId: stoveOf(state).id });
    expect(firstWorker(state).task).toBeNull();
  });

  it('a worker starts out on the route it was picked by', () => {
    const state = twoWorkers(5, 5);
    startCooking(state, stoveOf(state).id, 'brainBites', 3000);
    tick(state);
    const cook = firstWorker(state);
    expect(cook.task?.kind).toBe('cook');
    const end = cook.path.at(-1);
    expect(end && besideTile(stoveOf(state).tile)(end)).toBe(true);
  });

  it('two stoves are cooked at the same time by two workers', () => {
    const state = twoWorkers(4, 1);
    const second = placeItem(state, 'stove', { col: 5, row: 2 })!;
    startCooking(state, stoveOf(state).id, 'brainBites', 3000);
    startCooking(state, second.id, 'brainBites', 3000);
    runUntil(state, () => hasStarted(stoveOf(state).job) && hasStarted(second.job));
    const tasks = state.workers.map((w) => w.task?.kind);
    expect(tasks).toEqual(['cook', 'cook']);
  });

  it('two cooks at neighbouring stoves stand on different tiles', () => {
    // Stoves at (1,0) and (1,2) with (1,1) between them; (1,2) can also be cooked from (0,2).
    const state = twoWorkers(2, 1);
    firstWorker(state).pos = { col: 1, row: 1 };
    placeItem(state, 'chair', { col: 2, row: 2 }); // so the second cook's shortest way is via (1,1)
    const second = placeItem(state, 'stove', { col: 1, row: 2 })!;
    startCooking(state, stoveOf(state).id, 'brainBites', 3000);
    startCooking(state, second.id, 'brainBites', 3000);
    runUntil(state, () => hasStarted(stoveOf(state).job) && hasStarted(second.job));
    const [a, b] = state.workers.map((w) => w.pos);
    expect(a).toEqual({ col: 1, row: 1 });
    expect(b).toEqual({ col: 0, row: 2 });
  });

  it('while one worker cooks, another serves', () => {
    const state = twoWorkers(4, 1);
    startCooking(state, stoveOf(state).id, 'brainBites', 60_000);
    runUntil(state, () => hasStarted(stoveOf(state).job));
    const cook = state.workers.find((w) => w.task?.kind === 'cook')!;
    const other = state.workers.find((w) => w !== cook)!;

    stockBrainBites(state, 8);
    state.nextArrivalMs = 0;
    runUntil(state, () => other.task?.kind === 'serve');
    expect(cook.task?.kind).toBe('cook'); // still at the stove
  });
});
