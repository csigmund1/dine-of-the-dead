import { describe, expect, it } from 'vitest';
import { TICK_MS } from './clock';
import { startCooking } from './kitchen';
import { besideTile } from './occupancy';
import { createInitialState, tick, type GameState } from './state';
import {
  counterOf,
  firstWorker,
  itemOfKind,
  noArrivals,
  runUntil,
  seatZombie,
  stockBrainBites,
  stoveOf,
  ticksSpanning,
} from './testUtils';
import { HANDLING_MS, HANDOVER_MS, type HandlingKind } from './workers';

/** A finished pot on the stove, waiting to be carried to the counter. */
function potReady(): GameState {
  const state = noArrivals(createInitialState());
  startCooking(state, stoveOf(state).id, 'brainBites', 3000);
  stoveOf(state).job!.remainingMs = 0;
  return state;
}

const handlingIs = (state: GameState, kind: HandlingKind) =>
  firstWorker(state).handling?.kind === kind;

describe('handling a load', () => {
  it('lasts one run of the place animation; the load changes hands with the hands down', () => {
    expect(HANDLING_MS).toBe(875); // 7 frames at 8 fps
    expect(HANDOVER_MS).toEqual({ dropoff: 375, pickup: 625 });
  });

  it('the worker stands at the stove for the whole handling, taking the pot partway', () => {
    const state = potReady();
    runUntil(state, () => handlingIs(state, 'pickup'));
    const worker = firstWorker(state);
    expect(besideTile(stoveOf(state).tile)(worker.pos)).toBe(true);
    // The arrival tick is the first of the handling.
    expect(worker.handling).toEqual({ kind: 'pickup', elapsedMs: TICK_MS });
    const spot = { ...worker.pos };

    for (let t = 2; t <= ticksSpanning(HANDLING_MS); t++) {
      tick(state);
      expect(worker.pos).toEqual(spot);
      expect(worker.path).toEqual([]);
      const taken = t >= ticksSpanning(HANDOVER_MS.pickup);
      expect(worker.carrying?.kind).toBe(taken ? 'pot' : undefined);
      expect(stoveOf(state).job === undefined).toBe(taken);
      if (t < ticksSpanning(HANDLING_MS)) {
        expect(worker.handling).toEqual({ kind: 'pickup', elapsedMs: t * TICK_MS });
      }
    }
    // Then it is off to the counter (here right beside the stove: it starts putting the pot down).
    expect(worker.handling?.kind).not.toBe('pickup');
  });

  it('the pot reaches the counter partway through the drop-off; the worker is free after it', () => {
    const state = potReady();
    runUntil(state, () => handlingIs(state, 'dropoff'));
    const worker = firstWorker(state);
    expect(besideTile(counterOf(state).tile)(worker.pos)).toBe(true);

    const toHandover = runUntil(state, () => counterOf(state).dish !== undefined);
    expect(toHandover).toBe(ticksSpanning(HANDOVER_MS.dropoff) - 1);
    expect(worker.carrying).toBeNull();
    expect(worker.task).not.toBeNull(); // still setting it down

    const rest = runUntil(state, () => worker.task === null);
    expect(toHandover + rest).toBe(ticksSpanning(HANDLING_MS) - 1);
    expect(worker.handling).toBeNull();
  });

  it('serving and clearing plates pause at both ends too', () => {
    for (const setUp of [
      (s: GameState) => {
        stockBrainBites(s, 8);
        seatZombie(s);
      },
      (s: GameState) => {
        itemOfKind(s, 'table').dirtyPlates = 2;
      },
    ]) {
      const state = noArrivals(createInitialState());
      setUp(state);
      const seen: HandlingKind[] = [];
      tick(state);
      runUntil(state, () => {
        const kind = firstWorker(state).handling?.kind;
        if (kind && seen.at(-1) !== kind) seen.push(kind);
        return firstWorker(state).task === null;
      });
      expect(seen).toEqual(['pickup', 'dropoff']);
    }
  });

  it('stops, empty-handed, when the pot goes away before the hands reach it', () => {
    const state = potReady();
    runUntil(state, () => handlingIs(state, 'pickup'));
    delete stoveOf(state).job; // the pot is gone
    tick(state);
    expect(firstWorker(state).handling).toBeNull();
    expect(firstWorker(state).task).toBeNull();
    expect(firstWorker(state).carrying).toBeNull();
  });

  it('stops when a zombie being served leaves before the bowl is down', () => {
    const state = noArrivals(createInitialState());
    stockBrainBites(state, 8);
    const zombie = seatZombie(state);
    runUntil(state, () => handlingIs(state, 'dropoff'));
    state.customers = state.customers.filter((c) => c !== zombie); // it gave up and is gone
    tick(state);
    expect(firstWorker(state).handling).toBeNull();
    expect(firstWorker(state).carrying).toBeNull();
    expect(firstWorker(state).task).toBeNull();
  });

  it('starts again if the worker is moved off the spot before the handover', () => {
    const state = potReady();
    runUntil(state, () => handlingIs(state, 'pickup'));
    const worker = firstWorker(state);
    worker.pos = { col: 2, row: 2 }; // e.g. pushed off by a layout edit
    tick(state);
    expect(worker.handling).toBeNull();
    runUntil(state, () => handlingIs(state, 'pickup'));
    expect(worker.handling).toEqual({ kind: 'pickup', elapsedMs: TICK_MS });
  });
});
