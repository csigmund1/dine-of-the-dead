import { describe, expect, it } from 'vitest';
import { createCustomer, serveCustomer } from './customers';
import { DOOR_TILE } from './grid';
import { countVisit, hasNewGuest, lookAtGuest, meetEveryone } from './guests';
import type { SimEvent } from './ledger';
import { LOOKS } from './looks';
import { deserialize, serialize } from './save';
import { createInitialState, runTicks, type GameState } from './state';
import { noArrivals, seatZombie } from './testUtils';

/** A Glutton that has just reached the door. */
function gluttonAtTheDoor(state: GameState, id = state.nextCustomerId++) {
  state.customers.push({
    ...createCustomer({ id, chairId: null, order: 'brainBurger', kind: 'glutton' }),
    pos: { ...DOOR_TILE },
  });
}
const metIn = (events: readonly SimEvent[]) =>
  events.flatMap((event) => (event.kind === 'met' ? [event.look] : []));
const emptyDiner = () => noArrivals(createInitialState());

describe('the guest book', () => {
  it('counts a zombie once, when it steps through the door, served or not', () => {
    const state = emptyDiner();
    state.items = state.items.filter(({ kind }) => kind !== 'chair'); // it has to leave again
    gluttonAtTheDoor(state);
    expect(state.guests).toEqual({});
    expect(metIn(runTicks(state, 1))).toEqual(['zombie-glutton']);
    expect(metIn(runTicks(state, 600))).toEqual([]);
    expect(state.customers).toEqual([]);
    expect(state.guests).toEqual({ 'zombie-glutton': { visits: 1, fed: 0, isNew: true } });
  });

  it('counts how often each was fed', () => {
    const state = emptyDiner();
    const zombie = { ...seatZombie(state), look: 'zombie-cop' as const };
    serveCustomer(state, zombie);
    serveCustomer(state, zombie);
    expect(state.guests['zombie-cop']?.fed).toBe(2);
  });

  it('counts the next one of the same look, which is no longer a first meeting', () => {
    const state = emptyDiner();
    gluttonAtTheDoor(state);
    runTicks(state, 1);
    gluttonAtTheDoor(state);
    expect(metIn(runTicks(state, 1))).toEqual([]);
    expect(state.guests['zombie-glutton']?.visits).toBe(2);
  });

  it('has someone new until the player looks, and not again on the next visit', () => {
    const state = emptyDiner();
    expect(hasNewGuest(state)).toBe(false);
    countVisit(state, [], { look: 'zombie-glutton' });
    expect(hasNewGuest(state)).toBe(true);
    lookAtGuest(state, 'zombie-glutton');
    countVisit(state, [], { look: 'zombie-glutton' });
    expect(hasNewGuest(state)).toBe(false);
  });

  it('is there after a reload, which counts nobody again', () => {
    const state = emptyDiner();
    gluttonAtTheDoor(state);
    runTicks(state, 3);
    lookAtGuest(state, 'zombie-glutton');
    const loaded = deserialize(serialize(state, 0))!.state;
    expect(metIn(runTicks(loaded, 5))).toEqual([]);
    expect(loaded.guests).toEqual({ 'zombie-glutton': { visits: 1, fed: 0, isNew: false } });
  });

  it('lets dev mode meet everyone, without counting anyone again', () => {
    const state = emptyDiner();
    countVisit(state, [], { look: 'zombie-glutton' });
    countVisit(state, [], { look: 'zombie-glutton' });
    meetEveryone(state);
    expect(Object.keys(state.guests).sort()).toEqual([...LOOKS].sort());
    expect(state.guests['zombie-glutton']?.visits).toBe(2);
  });
});
