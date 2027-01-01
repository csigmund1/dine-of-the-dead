import type { Check } from './check';
import { servedPerMinute, type Customer } from './customers';
import type { DishId } from './dishes';
import { FAVORITE_DRAW, FAVORITES, hasFavorite } from './favorites';
import { BUBBLE_CHANCE } from './frenzy';
import { gainXp, spend, type SimEvent } from './ledger';
import { levelProgress } from './levels';
import { isSpecial, SPECIAL_LOOKS, specialShare } from './looks';
import { pickRandom, type RandomSource } from './random';
import { RECIPES, type RecipeId } from './recipes';
import type { GameState } from './state';

/**
 * The quest board (see "Quests" in docs/design.md): three quests at a time, one of each size, that
 * all count at once and pay XP. Story quests, the chapters, take the large one's place.
 */

export const QUEST_SIZES = ['small', 'medium', 'large'] as const;
export type QuestSize = (typeof QUEST_SIZES)[number];

/**
 * For each size: the minutes of steady serving it asks for (the large one is a day of looking in now
 * and then), the share of a level's XP it pays, and what a swap costs for each level reached.
 */
export const SIZES: Record<QuestSize, { minutes: number; share: number; swap: number }> = {
  small: { minutes: 15, share: 0.05, swap: 10 },
  medium: { minutes: 90, share: 0.12, swap: 25 },
  large: { minutes: 300, share: 0.25, swap: 50 },
};
/** Early levels go by quickly, so their quests are shorter: this share of the minutes. */
export const questPace = (level: number): number => Math.min(1, 0.2 + 0.08 * level);

export const QUEST_KINDS = [
  'dish',
  'zombies',
  'specials',
  'favorites',
  'bubbles',
  'frenzies',
] as const;
export type QuestKind = (typeof QUEST_KINDS)[number];

export type QuestGoal =
  /** Serve this many servings of a dish. */
  | { kind: 'dish'; dish: RecipeId }
  /** Serve zombies, specials, or specials their favorite; pop bubbles; set off frenzies. */
  | { kind: Exclude<QuestKind, 'dish'> };

export interface Quest {
  id: number;
  goal: QuestGoal;
  need: number;
  have: number;
  /** The chapter of the story it is, from 1; null for an ordinary quest. */
  chapter: number | null;
  /** The player has been told that it is done. */
  isReported: boolean;
}

/** Something the quest giver has to say about a chapter, as it begins or once it is done. */
export interface Telling {
  chapter: number;
  part: 'before' | 'after';
}

/** Quests are drawn with a random sequence of their own, so they don't change who comes in. */
export interface QuestBoard extends RandomSource {
  onBoard: Record<QuestSize, Quest>;
  nextId: number;
  /** How many chapters of the story are done. */
  chaptersDone: number;
  /** What the player has not read yet, oldest first. */
  toTell: Telling[];
}

/** The story, a chapter at a time: the level each begins at, and what it asks for. */
export const CHAPTERS: readonly { level: number; goal: QuestGoal; need: number }[] = [
  { level: 1, goal: { kind: 'dish', dish: 'brainBurger' }, need: 40 },
  { level: 3, goal: { kind: 'zombies' }, need: 250 },
  { level: 6, goal: { kind: 'favorites' }, need: 10 },
  { level: 9, goal: { kind: 'frenzies' }, need: 6 },
  { level: 12, goal: { kind: 'specials' }, need: 100 },
  { level: 15, goal: { kind: 'dish', dish: 'brainBurger' }, need: 200 },
];

/** The fewest worth asking for. */
const LEAST = { dish: 5, zombies: 5, specials: 3, favorites: 3, bubbles: 3, frenzies: 1 } as const;
/** How much of what a diner can serve it does serve over a long time (measured with a bot). */
const SERVED_SHARE = 0.95;
/** The share of bubbles a player is expected to pop, and the frenzies an hour that brings. */
const POPPED_SHARE = 0.5;
const FRENZIES_PER_HOUR = 8;
/** These need the player there, so they are never a whole day's quest. */
const WHILE_THERE: readonly QuestKind[] = ['bubbles', 'frenzies'];

/** A number that is easy to read: 5 to 19 as it is, then in fives, tens and fifties. */
function rounded(n: number): number {
  const step = n < 20 ? 1 : n < 100 ? 5 : n < 500 ? 10 : 50;
  return Math.round(n / step) * step;
}

type Ask = Pick<Quest, 'goal' | 'need'>;

/** Everything a quest of this size could ask of this diner now. */
export function possibleQuests(state: GameState, size: QuestSize): Ask[] {
  const minutes = SIZES[size].minutes * questPace(state.level);
  const served = servedPerMinute(state) * SERVED_SHARE * minutes;
  const specials = served * specialShare(state.level);
  const known = new Set<DishId>(state.knownRecipes);
  const favorites = SPECIAL_LOOKS.some((look) => known.has(FAVORITES[look]))
    ? (specials / SPECIAL_LOOKS.length) * FAVORITE_DRAW
    : 0;
  const counts: Record<Exclude<QuestKind, 'dish'>, number> = {
    zombies: served,
    specials,
    favorites,
    bubbles: served * BUBBLE_CHANCE * POPPED_SHARE,
    frenzies: (minutes / 60) * FRENZIES_PER_HOUR,
  };
  const dishes = state.knownRecipes.map((dish): Ask => {
    const pots = Math.floor((minutes * 60_000) / RECIPES[dish].cookMs);
    // One stove makes this many; no more than half the zombies have any one dish.
    const need = Math.min(pots * RECIPES[dish].servings, served / 2);
    return { goal: { kind: 'dish', dish }, need: rounded(need) };
  });
  const others = (Object.keys(counts) as (keyof typeof counts)[])
    .filter((kind) => size !== 'large' || !WHILE_THERE.includes(kind))
    .map((kind): Ask => ({ goal: { kind }, need: rounded(counts[kind]) }));
  return [...dishes, ...others].filter(({ goal, need }) => need >= LEAST[goal.kind]);
}

/** One of `asks`, each kind as likely as the others however many dishes there are. */
function pickAsk(source: RandomSource, asks: readonly Ask[]): Ask | undefined {
  const kind = pickRandom(source, [...new Set(asks.map(({ goal }) => goal.kind))]);
  return pickRandom(
    source,
    asks.filter(({ goal }) => goal.kind === kind),
  );
}

const sameGoal = (a: QuestGoal, b: QuestGoal): boolean =>
  a.kind === b.kind && (a.kind !== 'dish' || (b.kind === 'dish' && a.dish === b.dish));

/** A new quest for a place on the board: unlike those on it, the one it replaces among them. */
function drawQuest(state: GameState, board: QuestBoard, size: QuestSize, seen: Quest[]): Quest {
  const blank = { id: board.nextId++, have: 0, isReported: false };
  const next = CHAPTERS[board.chaptersDone];
  if (size === 'large' && next && state.level >= next.level) {
    const chapter = board.chaptersDone + 1;
    board.toTell.push({ chapter, part: 'before' });
    return { ...blank, goal: next.goal, need: next.need, chapter };
  }
  const asks = possibleQuests(state, size);
  const otherGoals = asks.filter(({ goal }) => !seen.some((quest) => sameGoal(quest.goal, goal)));
  const otherKinds = otherGoals.filter(
    ({ goal }) => !seen.some((quest) => quest.goal.kind === goal.kind),
  );
  const ask = pickAsk(board, otherKinds) ??
    pickAsk(board, otherGoals) ??
    pickAsk(board, asks) ?? { goal: { kind: 'zombies' }, need: LEAST.zombies };
  return { ...blank, ...ask, chapter: null };
}

/** A board with three new quests, for a diner that has `chaptersDone` of the story behind it. */
export function newQuestBoard(state: GameState, seed: number, chaptersDone = 0): QuestBoard {
  const onBoard = {} as Record<QuestSize, Quest>;
  const board: QuestBoard = { rngState: seed >>> 0, nextId: 1, chaptersDone, toTell: [], onBoard };
  for (const size of QUEST_SIZES)
    onBoard[size] = drawQuest(state, board, size, Object.values(onBoard));
  return board;
}

const replaceQuest = (state: GameState, size: QuestSize): void => {
  const { quests } = state;
  quests.onBoard[size] = drawQuest(state, quests, size, Object.values(quests.onBoard));
};

export const isQuestDone = ({ have, need }: Quest): boolean => have >= need;

/** What a quest pays: a share of the level the player is on. */
export const questXp = (state: Pick<GameState, 'xp' | 'level'>, size: QuestSize): number =>
  Math.max(1, Math.round(levelProgress(state).needed * SIZES[size].share));

export const collectCheck = (
  state: GameState,
  size: QuestSize,
): Check<'notDone', { quest: Quest; xp: number }> => {
  const quest = state.quests.onBoard[size];
  return isQuestDone(quest)
    ? { result: 'ok', quest, xp: questXp(state, size) }
    : { result: 'notDone' };
};

/** Takes a finished quest's XP and puts up the next one. Returns the XP; 0 if it is not done. */
export function collectQuest(state: GameState, size: QuestSize): number {
  const check = collectCheck(state, size);
  if (check.result !== 'ok') return 0;
  gainXp(state, check.xp);
  const { chapter } = check.quest;
  if (chapter !== null) {
    state.quests.chaptersDone = chapter;
    state.quests.toTell.push({ chapter, part: 'after' });
  }
  replaceQuest(state, size);
  return check.xp;
}

export type SwapResult = 'ok' | 'story' | 'done' | 'notEnoughCoins';

export const swapPrice = ({ level }: Pick<GameState, 'level'>, size: QuestSize): number =>
  SIZES[size].swap * level;

/** Whether a quest can be swapped for another: its price, or why not. */
export function swapCheck(state: GameState, size: QuestSize): Check<SwapResult, { price: number }> {
  const quest = state.quests.onBoard[size];
  if (quest.chapter !== null) return { result: 'story' };
  if (isQuestDone(quest)) return { result: 'done' };
  const price = swapPrice(state, size);
  return state.coins < price ? { result: 'notEnoughCoins' } : { result: 'ok', price };
}

/** Pays to have a quest replaced by another. See swapCheck for why it may refuse. */
export function swapQuest(state: GameState, size: QuestSize): SwapResult {
  const check = swapCheck(state, size);
  if (check.result !== 'ok') return check.result;
  spend(state, check.price);
  replaceQuest(state, size);
  return 'ok';
}

/** The player has read the oldest of what there was to tell. */
export function hearTelling(state: GameState): void {
  state.quests.toTell.shift();
}

/** Dev mode: every quest on the board is done. */
export function finishQuests({ quests }: GameState): void {
  for (const quest of Object.values(quests.onBoard)) quest.have = quest.need;
}

function count(state: GameState, amount: (goal: QuestGoal) => number): void {
  for (const quest of Object.values(state.quests.onBoard))
    quest.have = Math.min(quest.need, quest.have + amount(quest.goal));
}

/** A zombie was given its food, or bought a serving while the player was away (then without a look). */
export function countQuestServed(
  state: GameState,
  served: Pick<Customer, 'order' | 'servings'> & Partial<Pick<Customer, 'look'>>,
): void {
  const { look, order, servings } = served;
  count(state, (goal) => {
    switch (goal.kind) {
      case 'dish':
        return goal.dish === order ? servings : 0;
      case 'zombies':
        return 1;
      case 'specials':
        return look && isSpecial(look) ? 1 : 0;
      case 'favorites':
        return look && hasFavorite({ look, order }) ? 1 : 0;
      default:
        return 0;
    }
  });
}

/** A bubble was popped, or a frenzy set off. */
export const countQuestMoment = (state: GameState, kind: 'bubbles' | 'frenzies'): void =>
  count(state, (goal) => (goal.kind === kind ? 1 : 0));

/** Reports each quest that is done, once, as a 'questDone' event. */
export function reportQuests(state: GameState, events: SimEvent[]): void {
  for (const size of QUEST_SIZES) {
    const quest = state.quests.onBoard[size];
    if (quest.isReported || !isQuestDone(quest)) continue;
    quest.isReported = true;
    events.push({ kind: 'questDone', quest });
  }
}
