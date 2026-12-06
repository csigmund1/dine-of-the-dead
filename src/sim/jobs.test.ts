import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { DIRECTIONS, nearestTile, sameTile } from './grid';
import { moveItem, placeItem } from './items';
import { startCooking } from './kitchen';
import { besideTile } from './pathfinding';
import { RECIPES } from './recipes';
import { createInitialState, runTicks, tick, type GameState } from './state';

const COOK_MS = 3000;
const stoveOf = (s: GameState) => s.items.find((i) => i.kind === 'stove')!;
const counterOf = (s: GameState) => s.items.find((i) => i.kind === 'counter')!;
const workerOf = (s: GameState) => s.workers[0]!;

/** Runs ticks until `done` is true; fails the test if it takes longer than `max`. */
function runUntil(state: GameState, done: () => boolean, max = 2000): number {
  for (let i = 0; i < max; i++) {
    if (done()) return i;
    tick(state);
  }
  throw new Error('condition never became true');
}

function cookOne(): GameState {
  const state = createInitialState();
  startCooking(state, stoveOf(state).id, 'brainBites', COOK_MS);
  return state;
}

describe('cooking', () => {
  it('a free worker walks to the stove and cooks there', () => {
    const state = cookOne();
    runUntil(state, () => stoveOf(state).job?.stage === 'cooking');
    const worker = workerOf(state);
    expect(worker.task).toEqual({ kind: 'cook', stoveId: stoveOf(state).id });
    expect(besideTile(stoveOf(state).tile)(worker.pos)).toBe(true);
  });

  it('the timer only runs while the cook is at the stove, then the pot is done', () => {
    const state = cookOne();
    runUntil(state, () => stoveOf(state).job?.stage === 'cooking');
    const ticks = runUntil(state, () => stoveOf(state).job?.stage === 'done');
    // The tick that starts cooking also counts down once.
    expect(ticks).toBe(COOK_MS / TICK_MS - 1);
  });

  it('the cook stays at the stove for the whole cook', () => {
    const state = cookOne();
    runUntil(state, () => stoveOf(state).job?.stage === 'cooking');
    const spot = { ...workerOf(state).pos };
    while (stoveOf(state).job?.stage === 'cooking') {
      tick(state);
      expect(workerOf(state).pos).toEqual(spot);
    }
  });

  it('finishing a pot gives the recipe XP', () => {
    const state = cookOne();
    runUntil(state, () => stoveOf(state).job?.stage === 'done');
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
    runUntil(state, () => stoveOf(state).job?.stage === 'done');
    runTicks(state, 100);
    expect(stoveOf(state).job?.stage).toBe('done');
    expect(workerOf(state).task).toBeNull();

    // Freeing the counter lets the worker deliver.
    delete counterOf(state).dish;
    runUntil(state, () => counterOf(state).dish?.recipeId === 'brainBites');
  });

  it('moving the stove mid-cook pauses the timer until the cook catches up', () => {
    const state = cookOne();
    runUntil(state, () => stoveOf(state).job?.stage === 'cooking');
    runTicks(state, 5);
    const left = stoveOf(state).job!.remainingMs;
    expect(moveItem(state, stoveOf(state).id, { col: 5, row: 5 })).toBe(true);
    tick(state);
    expect(stoveOf(state).job!.remainingMs).toBe(left); // cook is walking, not cooking
    runUntil(state, () => stoveOf(state).job?.stage === 'done');
    expect(besideTile({ col: 5, row: 5 })(workerOf(state).pos)).toBe(true);
  });

  it('the worker faces the stove while cooking', () => {
    const state = cookOne();
    runUntil(state, () => stoveOf(state).job?.stage === 'cooking');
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
    expect(stove.job?.stage).toBe('waiting');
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
