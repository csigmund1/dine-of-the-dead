import { describe, expect, it } from 'vitest';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { createInitialState, runTicks } from './state';

describe('save data', () => {
  it('loads back exactly what was saved', () => {
    const state = createInitialState();
    runTicks(state, 50);
    state.coins = 1234;
    state.xp = 56;
    state.brains = 3;
    state.items[0]!.tile = { col: 5, row: 5 };
    state.items[0]!.job = {
      recipeId: 'brainBites',
      remainingMs: 1234,
      totalMs: 3000,
    };
    state.items[1]!.dish = { recipeId: 'brainBites', servings: 8 };
    state.workers[0]!.task = { kind: 'deliver', stoveId: 1, counterId: 2 };
    state.workers[0]!.carrying = { recipeId: 'brainBites', servings: 8 };
    state.customers.push({
      id: 3,
      pos: { col: 0, row: 4.5 },
      path: [{ col: 0, row: 4 }],
      facing: 'rowMinus',
      stage: 'arriving',
      chairId: 4,
      order: 'brainBites',
      waitedMs: 0,
    });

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

  it.each([
    ['no save', null],
    ['not JSON', '{oops'],
    ['not an object', '42'],
    ['wrong version', JSON.stringify({ version: 999, savedAtMs: 0, state: createInitialState() })],
    ['missing state', JSON.stringify({ version: SAVE_VERSION, savedAtMs: 0 })],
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
      'bad customer stage',
      JSON.stringify({
        version: SAVE_VERSION,
        savedAtMs: 0,
        state: {
          ...createInitialState(),
          customers: [
            {
              id: 1,
              pos: { col: 0, row: 5 },
              path: [],
              facing: 'colPlus',
              stage: 'dancing',
              chairId: 4,
              order: 'brainBites',
              waitedMs: 0,
            },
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
