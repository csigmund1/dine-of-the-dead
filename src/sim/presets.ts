import { learn, recipesTaught, STARTING_BOOKS, type BookId } from './books';
import { openBook } from './challenges';
import { ofKind, placeItem, type FurnitureSet, type ItemFacing, type ItemKind } from './items';
import { stockCounter } from './kitchen';
import { gainXp, reachLevels } from './ledger';
import { xpForLevel } from './levels';
import { CHAPTERS, newQuestBoard } from './quests';
import type { Dish } from './recipes';
import { NODE_IDS, type Lobe, type LobeSlot, type NodeId } from './skillNodes';
import { buyNode } from './skillTree';
import { createInitialState, runTicks, type GameState } from './state';
import { createWorker } from './workers';

/**
 * Ready-made restaurants at several stages of the game, so late things can be tested without playing
 * up to them (dev mode, `?preset=`). They are built from rules rather than kept as saves, so they
 * go on working when the save format changes. Each is one a player could really have at its level.
 */
interface Stage {
  name: string;
  level: number;
  coins: number;
  workers: number;
  /** Cookbooks owned besides the starting one. */
  books: readonly BookId[];
  /** What is on the counters, in the order they appear in `floor`. */
  dishes: readonly Dish[];
  /**
   * Skill nodes owned, in the order bought: deeper into the lobes at a higher level. A few of the
   * level's brains are left to spend.
   */
  nodes: readonly NodeId[];
  /** What its furniture looks like. */
  set: FurnitureSet;
  /**
   * The floor from above, one character a tile (see LEGEND). The door is at column 0, row 5. Chairs
   * face all four ways, so that every view of sitting and eating can be checked.
   */
  floor: readonly string[];
}

/** What each character of a floor map stands for; a chair's arrow points at its table. */
const LEGEND: Readonly<Record<string, { kind: ItemKind; facing?: ItemFacing }>> = {
  S: { kind: 'stove' },
  C: { kind: 'counter' },
  K: { kind: 'sink' },
  T: { kind: 'table' },
  '^': { kind: 'chair', facing: 'rowMinus' },
  v: { kind: 'chair', facing: 'rowPlus' },
  '<': { kind: 'chair', facing: 'colMinus' },
  '>': { kind: 'chair', facing: 'colPlus' },
};

const inLobe = (lobe: Lobe, ...slots: readonly LobeSlot[]): NodeId[] =>
  slots.map((slot) => `${lobe}-${slot}` as const);

export const STAGES = {
  early: {
    name: 'Early',
    level: 3,
    coins: 300,
    workers: 2,
    books: ['deadOfMorning'],
    dishes: [{ recipeId: 'fingerFries', servings: 20 }],
    nodes: [...inLobe('kitchen', 1, 2), ...inLobe('service', 1, 2)],
    set: 'grimy',
    floor: [
      '.S.C.K.', //
      '.......',
      '.v..>T.',
      '.T.....',
      '....T..',
      '..T<^..',
      '.......',
    ],
  },
  mid: {
    name: 'Mid',
    level: 6,
    coins: 1500,
    workers: 3,
    books: ['deadOfMorning', 'sweetRotSweets'],
    dishes: [
      { recipeId: 'fangedBurger', servings: 100 },
      { recipeId: 'cursedCaramelApple', servings: 30 },
    ],
    nodes: [
      ...inLobe('kitchen', 1, 2, 5, 6, 'right'), // Big Pots
      ...inLobe('service', 1, 2),
      ...inLobe('dining', 1, 2),
      ...inLobe('street', 1),
    ],
    set: 'retro',
    floor: [
      '.SSCC.K.', //
      '........',
      '.v.v.>T.',
      '.T.T....',
      '.....T<.',
      '..T.....',
      '..^.>T..',
      '........',
    ],
  },
  /** The user's own diner, from a screenshot (2026-12-15). */
  late: {
    name: 'Late',
    level: 10,
    coins: 8000,
    workers: 2,
    books: ['deadOfMorning', 'butchersCrypt'],
    dishes: [
      { recipeId: 'intestineSausageLink', servings: 183 },
      { recipeId: 'moldyGrilledCheese', servings: 51 },
    ],
    nodes: [
      ...inLobe('kitchen', 1, 2, 3, 4, 'left', 7, 8, 'big'), // Hot Stoves, Simmer
      ...inLobe('service', 1, 2, 5, 6, 'right'), // Stacked Plates
      ...inLobe('dining', 1, 2, 5, 6),
      ...inLobe('street', 1, 2),
    ],
    set: 'midnight',
    floor: [
      '.SCC.K...',
      '.........',
      '..vv.vv..',
      '..TT.TT..',
      '.>T...T<.',
      '.........',
      '.>T...T<.',
      '..TT.TT..',
      '..^^.^^..',
    ],
  },
  endgame: {
    name: 'Endgame',
    level: 27, // the first level with brains enough for every node
    coins: 100_000,
    workers: 4,
    books: ['deadOfMorning', 'sweetRotSweets', 'butchersCrypt', 'witchsCauldron', 'gutNoodleHouse'],
    dishes: [
      { recipeId: 'ribcageRibs', servings: 320 },
      { recipeId: 'monsterMeatPie', servings: 200 },
      { recipeId: 'coffinCakeSlice', servings: 320 },
      { recipeId: 'eyeballSoup', servings: 30 },
    ],
    nodes: NODE_IDS,
    set: 'highclass',
    floor: [
      '.SSSSCCCCK', //
      '..........',
      '.v.v.v.v.v',
      '.T.T.T.T.T',
      '.>T.T<.>T.',
      '..........',
      '.>T.T<.T<.',
      '..........',
      '.T.T.T.T..',
      '.^.^.^.^..',
    ],
  },
} as const satisfies Record<string, Stage>;

type StageId = keyof typeof STAGES;
/** A stage, or a new game. */
export type PresetId = 'new' | StageId;

export const STAGE_IDS = Object.keys(STAGES) as StageId[];
export const PRESET_IDS: readonly PresetId[] = ['new', ...STAGE_IDS];

export const isPresetId = (id: string | null): id is PresetId =>
  (PRESET_IDS as readonly (string | null)[]).includes(id);

/** What a preset is called, and what is in it. */
export function presetInfo(id: PresetId): { name: string; detail: string } {
  if (id === 'new') return { name: 'New game', detail: 'Level 1, as a new player starts' };
  const { name, level, workers, floor, nodes }: Stage = STAGES[id];
  const tree =
    nodes.length === NODE_IDS.length ? 'every skill node' : `${nodes.length} skill nodes`;
  return {
    name,
    detail: `Level ${level}, ${floor.length}×${floor.length} floor, ${workers} workers, ${tree}`,
  };
}

/** Sim time a stage has already run when it is opened, so zombies are in and workers are busy. */
const WARM_UP_TICKS = 600;

/** The restaurant a preset starts with: the same every time. */
export function presetState(id: PresetId): GameState {
  if (id === 'new') return createInitialState();
  const state = stageState(STAGES[id]);
  runTicks(state, WARM_UP_TICKS);
  return state;
}

function stageState(stage: Stage): GameState {
  const state = createInitialState();
  state.coins = stage.coins;
  state.ownedBooks = [...STARTING_BOOKS, ...stage.books];
  for (const id of stage.books) openBook(state, id);
  learn(state, recipesTaught(state.ownedBooks, stage.level)); // as if their challenges were done
  gainXp(state, xpForLevel(stage.level));
  reachLevels(state, []); // grants each level's brains
  for (const id of stage.nodes) {
    const result = buyNode(state, id);
    if (result !== 'ok') throw new Error(`Preset ${stage.name} can't buy ${id}: ${result}`);
  }
  state.workers = Array.from({ length: stage.workers }, (_, i) =>
    createWorker(i + 1, { col: i + 1, row: 1 }),
  );
  furnish(state, stage);
  state.items
    .filter(ofKind('counter'))
    .forEach((counter, i) => stage.dishes[i] && stockCounter(counter, { ...stage.dishes[i] }));
  // The chapters of the levels before are done and read; this level's, if it has one, is next.
  const chaptersDone = CHAPTERS.filter(({ level }) => level < stage.level).length;
  state.quests = newQuestBoard(state, 1, chaptersDone);
  return state;
}

/** Replaces the furniture and floor with what the map shows. */
function furnish(state: GameState, { floor, set }: Stage): void {
  state.floorSize = floor.length;
  state.items = [];
  floor.forEach((line, row) =>
    [...line].forEach((char, col) => {
      const item = LEGEND[char];
      if (item && !placeItem(state, item.kind, { col, row }, item.facing, set))
        throw new Error(`Preset floor blocked at column ${col}, row ${row}`);
    }),
  );
}
