import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { DIRECTIONS, nearestTile, sameTile } from './grid';
import { moveItem } from './items';
import { isDone, startCooking } from './kitchen';
import { RECIPES } from './recipes';
import { createInitialState, runTicks, tick, type GameState } from './state';
import {
  counterOf,
  firstWorker,
  frontOf,
  hasStarted,
  runUntil,
  stoveOf,
  placeAnyway,
} from './testUtils';

const COOK_MS = 3000;
const started = (s: GameState) => hasStarted(stoveOf(s).job);
const done = (s: GameState) => !!stoveOf(s).job && isDone(stoveOf(s).job!);

function cookOne(): GameState {
  const state = createInitialState();
  startCooking(state, stoveOf(state).id, 'brainBurger', COOK_MS);
  return state;
}

describe('cooking', () => {
  it('a free worker walks to the stove and cooks there', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    const worker = firstWorker(state);
    expect(worker.task).toEqual({ kind: 'cook', stationId: stoveOf(state).id });
    expect(worker.pos).toEqual(frontOf(stoveOf(state)));
  });

  it('the timer only runs while the cook is at the stove, then the pot is done', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    const ticks = runUntil(state, () => done(state));
    // The tick that starts cooking also counts down once.
    expect(ticks).toBe(COOK_MS / TICK_MS - 1);
  });

  it('the cook stays at the stove for the whole cook', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    const spot = { ...firstWorker(state).pos };
    while (!done(state)) {
      tick(state);
      expect(firstWorker(state).pos).toEqual(spot);
    }
  });

  it('finishing a pot gives the recipe XP', () => {
    const state = cookOne();
    runUntil(state, () => done(state));
    expect(state.xp).toBe(RECIPES.brainBurger.xp);
  });

  it('the worker carries the pot to the counter, which then holds the servings', () => {
    const state = cookOne();
    runUntil(state, () => firstWorker(state).carrying !== null);
    expect(stoveOf(state).job).toBeUndefined();
    expect(firstWorker(state).carrying).toEqual({
      kind: 'pot',
      dish: { recipeId: 'brainBurger', servings: 8 },
    });

    runUntil(state, () => counterOf(state).dish !== undefined);
    expect(counterOf(state).dish).toEqual({ recipeId: 'brainBurger', servings: 8 });
    expect(firstWorker(state).carrying).toBeNull();
    runUntil(state, () => firstWorker(state).handling === null);
    expect(firstWorker(state).task).toBeNull();
  });

  it('a second pot of the same dish adds to the counter', () => {
    const state = cookOne();
    runUntil(state, () => counterOf(state).dish !== undefined);
    startCooking(state, stoveOf(state).id, 'brainBurger', COOK_MS);
    runUntil(state, () => counterOf(state).dish?.servings === 16);
  });

  it('with no counter able to take it, the pot waits on the stove', () => {
    const state = cookOne();
    state.knownRecipes.push('fingerFries');
    counterOf(state).dish = { recipeId: 'fingerFries', servings: 5 };
    runUntil(state, () => done(state));
    runTicks(state, 100);
    expect(done(state)).toBe(true);
    // Not taking the pot anywhere (it may be serving a zombie that came for the fries).
    expect(firstWorker(state).task?.kind).not.toBe('deliver');

    // Freeing the counter lets the worker deliver.
    delete counterOf(state).dish;
    runUntil(state, () => counterOf(state).dish?.recipeId === 'brainBurger');
  });

  it('moving the stove mid-cook pauses the timer until the cook catches up', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    runTicks(state, 5);
    const left = stoveOf(state).job!.remainingMs;
    expect(moveItem(state, stoveOf(state).id, { col: 3, row: 3 })).toBe(true);
    tick(state);
    expect(stoveOf(state).job!.remainingMs).toBe(left); // cook is walking, not cooking
    runUntil(state, () => done(state));
    expect(firstWorker(state).pos).toEqual({ col: 3, row: 4 }); // in front of it
  });

  it('the worker faces the stove while cooking', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    tick(state);
    const w = firstWorker(state);
    const stove = stoveOf(state).tile;
    const dir = { col: stove.col - w.pos.col, row: stove.row - w.pos.row };
    expect(dir).toEqual(DIRECTIONS[w.facing]);
  });

  it('an unreachable stove is never assigned', () => {
    const state = createInitialState();
    state.items = [];
    state.workers[0]!.pos = { col: 0, row: 0 };
    const stove = placeAnyway(state, 'stove', { col: 5, row: 5 });
    placeAnyway(state, 'counter', { col: 4, row: 5 });
    placeAnyway(state, 'table', { col: 5, row: 4 });
    startCooking(state, stove.id, 'brainBurger', COOK_MS);
    runTicks(state, 100);
    expect(firstWorker(state).task).toBeNull();
    expect(hasStarted(stove.job)).toBe(false);
  });

  it('a stove whose front is blocked is never assigned, though its sides are open', () => {
    const state = cookOne();
    placeAnyway(state, 'chair', frontOf(stoveOf(state)));
    runTicks(state, 100);
    expect(firstWorker(state).task).toBeNull();
    expect(hasStarted(stoveOf(state).job)).toBe(false);
  });

  it('a stove is cooked from its front even when the cook starts at its side', () => {
    const state = cookOne();
    firstWorker(state).pos = { col: 0, row: 0 }; // beside the stove at (1,0), not in front
    runUntil(state, () => started(state));
    expect(firstWorker(state).pos).toEqual({ col: 1, row: 1 });
    expect(firstWorker(state).facing).toBe('rowMinus'); // toward the stove
  });

  it('gives up a job it can no longer reach, and takes it again once there is a way', () => {
    const state = cookOne();
    tick(state); // the job is assigned and the worker sets off
    expect(firstWorker(state).task?.kind).toBe('cook');
    // Wall the stove in on every side.
    for (const tile of [
      { col: 0, row: 0 },
      { col: 2, row: 0 },
      { col: 1, row: 1 },
    ]) {
      placeAnyway(state, 'chair', tile);
    }
    runTicks(state, 50);
    expect(firstWorker(state).task).toBeNull();
    expect(hasStarted(stoveOf(state).job)).toBe(false);

    state.items = state.items.filter((i) => !(i.tile.col === 1 && i.tile.row === 1));
    runUntil(state, () => done(state));
  });

  it('is deterministic', () => {
    const run = (): GameState => {
      const state = cookOne();
      runTicks(state, 137);
      return state;
    };
    expect(run()).toEqual(run());
  });

  it('never walks the worker through furniture while working', () => {
    const state = cookOne();
    for (let i = 0; i < 300; i++) {
      tick(state);
      const here = nearestTile(firstWorker(state).pos);
      expect(state.items.some((it) => sameTile(it.tile, here))).toBe(false);
    }
  });
});
