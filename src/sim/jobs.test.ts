import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { DIRECTIONS, nearestTile, sameTile } from './grid';
import { moveItem, placeItem } from './items';
import { isDone, startCooking } from './kitchen';
import { besideTile } from './occupancy';
import { RECIPES } from './recipes';
import { createInitialState, runTicks, tick, type GameState } from './state';
import { hasStarted, itemOfKind, runUntil } from './testUtils';

const COOK_MS = 3000;
const stoveOf = (s: GameState) => itemOfKind(s, 'stove');
const counterOf = (s: GameState) => itemOfKind(s, 'counter');
const workerOf = (s: GameState) => s.workers[0]!;
const started = (s: GameState) => hasStarted(stoveOf(s).job);
const done = (s: GameState) => !!stoveOf(s).job && isDone(stoveOf(s).job!);

function cookOne(): GameState {
  const state = createInitialState();
  startCooking(state, stoveOf(state).id, 'brainBites', COOK_MS);
  return state;
}

describe('cooking', () => {
  it('a free worker walks to the stove and cooks there', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    const worker = workerOf(state);
    expect(worker.task).toEqual({ kind: 'cook', stoveId: stoveOf(state).id });
    expect(besideTile(stoveOf(state).tile)(worker.pos)).toBe(true);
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
    const spot = { ...workerOf(state).pos };
    while (!done(state)) {
      tick(state);
      expect(workerOf(state).pos).toEqual(spot);
    }
  });

  it('finishing a pot gives the recipe XP', () => {
    const state = cookOne();
    runUntil(state, () => done(state));
    expect(state.xp).toBe(RECIPES.brainBites.xp);
  });

  it('the worker carries the pot to the counter, which then holds the servings', () => {
    const state = cookOne();
    runUntil(state, () => workerOf(state).carrying !== null);
    expect(stoveOf(state).job).toBeUndefined();
    expect(workerOf(state).carrying).toEqual({ recipeId: 'brainBites', servings: 8 });

    runUntil(state, () => counterOf(state).dish !== undefined);
    expect(counterOf(state).dish).toEqual({ recipeId: 'brainBites', servings: 8 });
    expect(workerOf(state).carrying).toBeNull();
    expect(workerOf(state).task).toBeNull();
  });

  it('a second pot of the same dish adds to the counter', () => {
    const state = cookOne();
    runUntil(state, () => counterOf(state).dish !== undefined);
    startCooking(state, stoveOf(state).id, 'brainBites', COOK_MS);
    runUntil(state, () => counterOf(state).dish?.servings === 16);
  });

  it('with no counter able to take it, the pot waits on the stove', () => {
    const state = cookOne();
    state.knownRecipes.push('fingerFries');
    counterOf(state).dish = { recipeId: 'fingerFries', servings: 5 };
    runUntil(state, () => done(state));
    runTicks(state, 100);
    expect(done(state)).toBe(true);
    expect(workerOf(state).task).toBeNull();

    // Freeing the counter lets the worker deliver.
    delete counterOf(state).dish;
    runUntil(state, () => counterOf(state).dish?.recipeId === 'brainBites');
  });

  it('moving the stove mid-cook pauses the timer until the cook catches up', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    runTicks(state, 5);
    const left = stoveOf(state).job!.remainingMs;
    expect(moveItem(state, stoveOf(state).id, { col: 5, row: 5 })).toBe(true);
    tick(state);
    expect(stoveOf(state).job!.remainingMs).toBe(left); // cook is walking, not cooking
    runUntil(state, () => done(state));
    expect(besideTile({ col: 5, row: 5 })(workerOf(state).pos)).toBe(true);
  });

  it('the worker faces the stove while cooking', () => {
    const state = cookOne();
    runUntil(state, () => started(state));
    tick(state);
    const w = workerOf(state);
    const stove = stoveOf(state).tile;
    const dir = { col: stove.col - w.pos.col, row: stove.row - w.pos.row };
    expect(dir).toEqual(DIRECTIONS[w.facing]);
  });

  it('an unreachable stove is never assigned', () => {
    const state = createInitialState();
    state.items = [];
    state.workers[0]!.pos = { col: 0, row: 0 };
    const stove = placeItem(state, 'stove', { col: 5, row: 5 })!;
    placeItem(state, 'counter', { col: 4, row: 5 });
    placeItem(state, 'table', { col: 5, row: 4 });
    startCooking(state, stove.id, 'brainBites', COOK_MS);
    runTicks(state, 100);
    expect(workerOf(state).task).toBeNull();
    expect(hasStarted(stove.job)).toBe(false);
  });

  it('gives up a job it can no longer reach, and takes it again once there is a way', () => {
    const state = cookOne();
    tick(state); // the job is assigned and the worker sets off
    expect(workerOf(state).task?.kind).toBe('cook');
    // Wall the stove in on every side.
    for (const tile of [
      { col: 0, row: 0 },
      { col: 2, row: 0 },
      { col: 1, row: 1 },
    ]) {
      expect(placeItem(state, 'chair', tile)).not.toBeNull();
    }
    runTicks(state, 50);
    expect(workerOf(state).task).toBeNull();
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
      const here = nearestTile(workerOf(state).pos);
      expect(state.items.some((it) => sameTile(it.tile, here))).toBe(false);
    }
  });
});
