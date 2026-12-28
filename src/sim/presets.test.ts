import { describe, expect, it } from 'vitest';
import { BOOKS } from './books';
import { EXPANSIONS, SHOP } from './catalog';
import { createCustomer, customerTable } from './customers';
import { DIRECTION_NAMES, STARTING_FLOOR_SIZE } from './grid';
import { ofKind } from './items';
import { STAFF_SLOT_LEVELS } from './levels';
import { PRESET_IDS, presetState, STAGE_IDS, STAGES } from './presets';
import { deserialize, serialize } from './save';
import { skillNode } from './skillNodes';
import { createInitialState, runTicks } from './state';

describe('presets', () => {
  it.each(PRESET_IDS)('%s is a valid save, the same every time', (id) => {
    const state = presetState(id);
    expect(deserialize(serialize(state, 0))?.state).toEqual(state);
    expect(presetState(id)).toEqual(state);
  });

  it('"new" is a new game', () => {
    expect(presetState('new')).toEqual(createInitialState());
  });

  it.each(STAGE_IDS)('%s is something a player could have at its level', (id) => {
    const stage = STAGES[id];
    const state = presetState(id);
    const { level } = stage;
    expect(state.level).toBe(level);
    for (const line of stage.floor) expect(line).toHaveLength(stage.floor.length);
    for (const item of state.items) expect(SHOP[item.kind].level).toBeLessThanOrEqual(level);
    const floors = EXPANSIONS.filter((e) => e.level <= level).map((e) => e.size);
    expect([STARTING_FLOOR_SIZE, ...floors]).toContain(state.floorSize);
    expect(STAFF_SLOT_LEVELS.filter((l) => l <= level).length).toBeGreaterThanOrEqual(
      state.workers.length,
    );
    for (const book of state.ownedBooks) expect(BOOKS[book].level).toBeLessThanOrEqual(level);
    for (const { recipeId } of stage.dishes) expect(state.knownRecipes).toContain(recipeId);
    expect(stage.dishes).toHaveLength(state.items.filter(ofKind('counter')).length);
    expect(state.brains).toBeGreaterThanOrEqual(0);
  });

  it.each(STAGE_IDS)('%s has zombies sitting down facing all four ways', (id) => {
    const state = presetState(id);
    const seated = new Set<string>();
    for (let i = 0; i < 3000 && seated.size < 4; i++) {
      runTicks(state, 1);
      for (const { stage, facing } of state.customers) if (stage === 'eating') seated.add(facing);
    }
    expect([...seated].sort()).toEqual([...DIRECTION_NAMES].sort());
  });

  it('have more of the skill tree at a higher level, with brains left until it is full', () => {
    const owned = STAGE_IDS.map((id) => presetState(id).ownedNodes.length);
    expect(owned).toEqual([...owned].sort((a, b) => a - b));
    expect(owned[0]).toBeGreaterThan(0);
    for (const id of STAGE_IDS.filter((stage) => stage !== 'endgame'))
      expect(presetState(id).brains).toBeGreaterThan(0);
    const sizes = (id: (typeof STAGE_IDS)[number]) =>
      new Set(presetState(id).ownedNodes.map((node) => skillNode(node).size));
    expect(sizes('mid')).toContain('medium');
    expect(sizes('late')).toContain('big');
  });

  it.each(STAGE_IDS)('%s opens busy, with a table at every chair, and goes on running', (id) => {
    const state = presetState(id);
    expect(state.customers.length).toBeGreaterThan(0);
    for (const chair of state.items.filter(ofKind('chair')))
      expect(
        customerTable(state, createCustomer({ id: 1, chairId: chair.id, order: 'brainBurger' })),
      ).toBeDefined();
    const events = runTicks(state, 600);
    expect(events.some((e) => e.kind === 'paid')).toBe(true);
  });
});
