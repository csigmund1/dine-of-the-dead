import { describe, expect, it } from 'vitest';
import { createCustomer } from './customers';
import { placeItem } from './items';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { newStats } from './stats';
import { itemOfKind, stockBrainBites } from './testUtils';
import { createInitialState, runTicks } from './state';

describe('save data', () => {
  it('loads back exactly what was saved', () => {
    const state = createInitialState();
    runTicks(state, 50);
    state.coins = 1234;
    state.xp = 56;
    state.brains = 3;
    state.bellRungMs = 1200;
    state.ownedNodes = ['kitchen-1', 'kitchen-2'];
    const stove = itemOfKind(state, 'stove');
    stove.tile = { col: 5, row: 5 };
    stove.job = {
      recipeId: 'brainBurger',
      remainingMs: 1234,
      totalMs: 3000,
      servings: 8,
    };
    stockBrainBites(state, 8);
    const second = placeItem(state, 'stove', { col: 3, row: 2 }, 'colPlus', 'midnight')!;
    second.job = { recipeId: 'spiderPizzaSlice', remainingMs: 0, totalMs: 9000, servings: 8 };
    itemOfKind(state, 'table').dirtyPlates = 2;
    itemOfKind(state, 'chair').facing = 'rowMinus'; // a back view: only chairs have one
    state.workers[0]!.task = { kind: 'deliver', stoveId: 1, counterId: 2 };
    state.workers[0]!.carrying = { kind: 'pot', dish: { recipeId: 'brainBurger', servings: 8 } };
    state.workers[0]!.handling = { kind: 'dropoff', elapsedMs: 300 };
    state.customers.push({
      ...createCustomer({ id: 3, chairId: 4, order: 'brainBurger' }),
      pos: { col: 0, row: 4.5 },
    });
    // One still on its way in, with no chair picked yet, standing at the door.
    state.customers.push({
      ...createCustomer({ id: 5, chairId: null, order: 'brainBurger' }),
      doorMs: 400,
    });
    // A VIP keeps its kind and its big order.
    state.customers.push(
      createCustomer({ id: 6, chairId: null, order: 'brainBurger', kind: 'glutton', servings: 12 }),
    );

    const loaded = deserialize(serialize(state, 1_700_000_000_000));

    expect(loaded).toEqual({ version: SAVE_VERSION, savedAtMs: 1_700_000_000_000, state });
  });

  it('a loaded game continues identically to one that was never saved', () => {
    const original = createInitialState();
    runTicks(original, 100);
    const loaded = deserialize(serialize(original, 0))!.state;

    runTicks(original, 100);
    runTicks(loaded, 100);

    expect(loaded).toEqual(original);
  });

  it.each<[string, Record<string, unknown>]>([
    ['no stats', { stats: undefined }],
    ['a stat missing', { stats: { ...newStats(), tips: undefined } }],
    ['a negative stat', { stats: { ...newStats(), tips: -1 } }],
    ['an unknown dish cooked', { stats: { ...newStats(), dishesCooked: { toast: 1 } } }],
    ['an unknown dish served', { stats: { ...newStats(), dishesServed: { toast: 1 } } }],
    ['no guest book', { guests: undefined }],
    ['an unknown guest', { guests: { ghost: { visits: 1, fed: 0, isNew: true } } }],
    ['a guest who never came', { guests: { zombie: { visits: 0, fed: 0, isNew: true } } }],
    ['a guest neither new nor not', { guests: { zombie: { visits: 1, fed: 0 } } }],
  ])('returns null for %s', (_, wrong) => {
    const state = { ...createInitialState(), ...wrong };
    expect(deserialize(JSON.stringify({ version: SAVE_VERSION, savedAtMs: 0, state }))).toBeNull();
  });

  it.each([
    ['no save', null],
    ['not JSON', '{oops'],
    ['not an object', '42'],
    ['wrong version', JSON.stringify({ version: 999, savedAtMs: 0, state: createInitialState() })],
    ['missing state', JSON.stringify({ version: SAVE_VERSION, savedAtMs: 0 })],
    [
      'a save from before zombies picked their chair at the door',
      JSON.stringify({ version: 19, savedAtMs: 0, state: createInitialState() }),
    ],
    [
      'a customer with no time at the door',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          customers: [
            {
              ...createCustomer({ id: 1, chairId: null, order: 'brainBurger' }),
              doorMs: undefined,
            },
          ],
        },
      }),
    ],
    [
      'a save from before workers paused to handle loads',
      JSON.stringify({ version: 11, savedAtMs: 0, state: createInitialState() }),
    ],
    [
      'bad handling',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          workers: [
            { ...createInitialState().workers[0], handling: { kind: 'juggle', elapsedMs: 0 } },
          ],
        },
      }),
    ],
    [
      'bad field',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: { ...createInitialState(), coins: 'lots' },
      }),
    ],
    [
      'negative field',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: { ...createInitialState(), coins: -5 },
      }),
    ],
    [
      'bad floor size',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: { ...createInitialState(), floorSize: 2.5 },
      }),
    ],
    [
      'item facing a way its kind is not drawn',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          items: [{ ...createInitialState().items[0], facing: 'rowMinus' }],
        },
      }),
    ],
    [
      'item in a set that does not exist',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          items: [{ ...createInitialState().items[0], set: 'gold' }],
        },
      }),
    ],
    [
      'unknown item kind',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          items: [{ id: 1, kind: 'piano', tile: { col: 0, row: 0 } }],
        },
      }),
    ],
    [
      'unknown recipe',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: { ...createInitialState(), knownRecipes: ['toast'] },
      }),
    ],
    [
      'unknown skill node',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: { ...createInitialState(), ownedNodes: ['cellar-1'] },
      }),
    ],
    [
      'bad customer stage',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          customers: [
            { ...createCustomer({ id: 1, chairId: 4, order: 'brainBurger' }), stage: 'dancing' },
          ],
        },
      }),
    ],
    [
      'an unknown kind of zombie',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          customers: [
            { ...createCustomer({ id: 1, chairId: 4, order: 'brainBurger' }), kind: 'vampire' },
          ],
        },
      }),
    ],
    [
      'bad random state',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: { ...createInitialState(), rngState: -1 },
      }),
    ],
  ])('returns null for %s', (_label, raw) => {
    expect(deserialize(raw)).toBeNull();
  });
});
