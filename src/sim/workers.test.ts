import { describe, expect, it } from 'vitest';
import { placeItem } from './items';
import { createInitialState, runTicks, type GameState } from './state';
import { nearestTile, sameTile } from './grid';
import { tilesClaimedBy } from './occupancy';
import { ticksFor } from './testUtils';
import { sendWorker, WORKER_SPEED, type Worker } from './workers';

/** Ticks needed to walk n tiles. */
const ticksToWalk = (tiles: number): number => Math.ceil(ticksFor((tiles / WORKER_SPEED) * 1000));

function setup(): { state: GameState; worker: Worker } {
  const state = createInitialState();
  state.items = [];
  const worker = state.workers[0]!;
  worker.pos = { col: 0, row: 0 };
  return { state, worker };
}

describe('worker movement', () => {
  it('starts standing still on its starting tile', () => {
    const state = createInitialState();
    expect(state.workers).toHaveLength(1);
    expect(state.workers[0]!.path).toEqual([]);
  });

  it('walks to a tile at its walking speed and stops there', () => {
    const { state, worker } = setup();
    expect(sendWorker(state, worker.id, { col: 3, row: 0 })).toBe(true);

    runTicks(state, ticksToWalk(3) - 1);
    expect(worker.pos.col).toBeLessThan(3);

    runTicks(state, 1);
    expect(worker.pos).toEqual({ col: 3, row: 0 });
    expect(worker.path).toEqual([]);

    runTicks(state, 50);
    expect(worker.pos).toEqual({ col: 3, row: 0 });
  });

  it('only ever moves along grid lines', () => {
    const { state, worker } = setup();
    sendWorker(state, worker.id, { col: 4, row: 3 });
    for (let i = 0; i < ticksToWalk(7); i++) {
      runTicks(state, 1);
      const offCol = worker.pos.col % 1 !== 0;
      const offRow = worker.pos.row % 1 !== 0;
      expect(offCol && offRow).toBe(false);
    }
    expect(worker.pos).toEqual({ col: 4, row: 3 });
  });

  it('faces the direction it is walking', () => {
    const { state, worker } = setup();
    sendWorker(state, worker.id, { col: 0, row: 2 });
    runTicks(state, 1);
    expect(worker.facing).toBe('rowPlus');
    sendWorker(state, worker.id, { col: 0, row: 0 });
    runTicks(state, ticksToWalk(1));
    expect(worker.facing).toBe('rowMinus');
  });

  it('walks around furniture', () => {
    const { state, worker } = setup();
    placeItem(state, 'table', { col: 1, row: 0 });
    sendWorker(state, worker.id, { col: 2, row: 0 });
    for (let i = 0; i < ticksToWalk(10); i++) {
      runTicks(state, 1);
      expect(sameTile(nearestTile(worker.pos), { col: 1, row: 0 })).toBe(false);
    }
    expect(worker.pos).toEqual({ col: 2, row: 0 });
  });

  it('refuses unreachable goals and furniture tiles, keeping its current plan', () => {
    const { state, worker } = setup();
    placeItem(state, 'stove', { col: 3, row: 3 });
    expect(sendWorker(state, worker.id, { col: 3, row: 3 })).toBe(false);
    expect(sendWorker(state, worker.id, { col: 9, row: 9 })).toBe(false);
    expect(sendWorker(state, 999, { col: 1, row: 1 })).toBe(false);
    expect(worker.path).toEqual([]);
  });

  it('finishes its current step before turning to a new goal', () => {
    const { state, worker } = setup();
    sendWorker(state, worker.id, { col: 3, row: 0 });
    runTicks(state, 2); // part-way to (1,0)
    sendWorker(state, worker.id, { col: 1, row: 2 });
    expect(worker.path[0]).toEqual({ col: 1, row: 0 });
    runTicks(state, ticksToWalk(4));
    expect(worker.pos).toEqual({ col: 1, row: 2 });
  });

  it('reroutes when furniture is placed in its way', () => {
    const { state, worker } = setup();
    sendWorker(state, worker.id, { col: 4, row: 0 });
    placeItem(state, 'counter', { col: 3, row: 0 });
    runTicks(state, ticksToWalk(10));
    expect(worker.pos).toEqual({ col: 4, row: 0 });
  });

  it('stops if its goal becomes unreachable', () => {
    const { state, worker } = setup();
    sendWorker(state, worker.id, { col: 4, row: 0 });
    placeItem(state, 'counter', { col: 4, row: 0 });
    runTicks(state, ticksToWalk(10));
    expect(worker.path).toEqual([]);
    expect(Number.isInteger(worker.pos.col) && Number.isInteger(worker.pos.row)).toBe(true);
  });

  it('claims the tile it stands on and the one it is stepping into', () => {
    const { state, worker } = setup();
    expect(tilesClaimedBy(worker)).toEqual([{ col: 0, row: 0 }]);
    sendWorker(state, worker.id, { col: 2, row: 0 });
    runTicks(state, 1);
    expect(tilesClaimedBy(worker)).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
    ]);
  });

  it('is deterministic', () => {
    const run = (): GameState => {
      const { state, worker } = setup();
      sendWorker(state, worker.id, { col: 5, row: 4 });
      runTicks(state, 17);
      return state;
    };
    expect(run()).toEqual(run());
  });
});
