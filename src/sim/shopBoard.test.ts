import { describe, expect, it } from 'vitest';
import { SHOP } from './catalog';
import type { ItemKind } from './items';
import { shopBoard } from './shopBoard';
import { createInitialState, type GameState } from './state';
import { atLevel, placeAnyway } from './testUtils';
import { createWorker } from './workers';

/** The starting diner (a stove, a counter, a sink, two tables with a chair, a worker) at a level. */
const dinerAt = (level: number): GameState => atLevel(createInitialState(), level);
const without = (state: GameState, kind: ItemKind): GameState => {
  state.items = state.items.filter((item) => item.kind !== kind);
  return state;
};
/** Past the sink, the last to unlock, with one, so nothing is new. */
const settled = (): GameState => dinerAt(SHOP.sink.level + 1);

describe("the shop's board", () => {
  it('shows what unlocked last, on the level it came, even if there is one already', () => {
    expect(shopBoard(dinerAt(SHOP.stove.level))).toMatchObject({ kind: 'stove', reason: 'new' });
    expect(shopBoard(dinerAt(SHOP.sink.level))).toMatchObject({ kind: 'sink', reason: 'new' });
  });

  it('keeps showing it on later levels until there is one', () => {
    const state = without(dinerAt(SHOP.sink.level + 3), 'sink');
    expect(shopBoard(state)).toMatchObject({ kind: 'sink', reason: 'new' });
    placeAnyway(state, 'sink', { col: 5, row: 0 });
    expect(shopBoard(state).reason).not.toBe('new');
  });

  it('suggests a chair first when a table has none, and says how many', () => {
    const state = without(settled(), 'chair');
    without(state, 'counter');
    expect(shopBoard(state)).toEqual({
      kind: 'chair',
      reason: 'tablesWithoutChairs',
      bareTables: 2,
    });
  });

  it('suggests a counter when there are more stoves than counters', () => {
    const state = settled();
    placeAnyway(state, 'stove', { col: 4, row: 0 });
    expect(shopBoard(state)).toEqual({ kind: 'counter', reason: 'fewCounters', bareTables: 0 });
  });

  it('suggests a stove when there are more workers than stoves', () => {
    const state = settled();
    expect(shopBoard(state).reason).not.toBe('fewStoves');
    state.workers.push(createWorker(2, { col: 0, row: 0 }));
    expect(shopBoard(state)).toMatchObject({ kind: 'stove', reason: 'fewStoves' });
  });

  it('suggests a sink above eight tables to a sink', () => {
    const state = settled();
    const add = (row: number, col: number) => {
      placeAnyway(state, 'table', { col, row });
      placeAnyway(state, 'chair', { col, row });
    };
    for (let i = 0; i < 6; i++) add(8, i);
    expect(shopBoard(state).reason).toBe('moreGuests');
    add(9, 0);
    expect(shopBoard(state)).toMatchObject({ kind: 'sink', reason: 'fewSinks' });
  });

  it('suggests another table when nothing is short, from the very start', () => {
    expect(shopBoard(dinerAt(1))).toEqual({ kind: 'table', reason: 'moreGuests', bareTables: 0 });
  });

  it('never suggests what is not for sale yet', () => {
    const state = dinerAt(1);
    state.workers.push(createWorker(2, { col: 0, row: 0 }));
    expect(SHOP[shopBoard(state).kind].level).toBe(1);
  });
});
