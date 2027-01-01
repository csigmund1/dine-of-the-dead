import { describe, expect, it } from 'vitest';
import { catchUp } from './away';
import { serveCustomer } from './customers';
import { fillMeter, popBubble } from './frenzy';
import { levelProgress, xpForLevel } from './levels';
import { PRESET_IDS, presetState } from './presets';
import {
  CHAPTERS,
  collectQuest,
  hearTelling,
  isQuestDone,
  newQuestBoard,
  possibleQuests,
  QUEST_SIZES,
  questXp,
  swapCheck,
  swapPrice,
  swapQuest,
  type Quest,
  type QuestGoal,
  type QuestSize,
} from './quests';
import { RECIPES } from './recipes';
import { deserialize, serialize } from './save';
import { createInitialState, tick, type GameState } from './state';
import { atLevel, noArrivals, rich, seatZombie, stockBrainBites } from './testUtils';

/** Puts a quest of our own on the board. */
function ask(state: GameState, size: QuestSize, goal: QuestGoal, need: number): Quest {
  const quest: Quest = { id: 99, goal, need, have: 0, chapter: null, isReported: false };
  state.quests.onBoard[size] = quest;
  return quest;
}
const finish = (state: GameState, size: QuestSize): Quest => {
  const quest = state.quests.onBoard[size];
  quest.have = quest.need;
  return quest;
};
/** A diner past the story, so that all three quests are ordinary. */
const afterTheStory = (level = 6): GameState => {
  const state = rich(level);
  state.quests = newQuestBoard(state, 5, CHAPTERS.length);
  return state;
};

describe('the quests on the board', () => {
  it('are three that ask for different things, in every diner', () => {
    for (const id of PRESET_IDS) {
      const state = presetState(id);
      for (let seed = 1; seed <= 40; seed++) {
        state.quests = newQuestBoard(state, seed, CHAPTERS.length);
        const goals = Object.values(state.quests.onBoard).map(({ goal }) => JSON.stringify(goal));
        expect(new Set(goals).size, `${id}, seed ${seed}: ${goals.join()}`).toBe(3);
      }
    }
  });

  it('ask only for dishes the player can cook, in the time there is', () => {
    const state = atLevel(createInitialState(), 10);
    state.knownRecipes = ['brainBurger', 'skinnedTomatoBurger']; // 1 minute and 12 hours
    const dishes = (size: QuestSize) =>
      possibleQuests(state, size).flatMap(({ goal }) => (goal.kind === 'dish' ? [goal.dish] : []));
    for (const size of QUEST_SIZES) expect(dishes(size)).toEqual(['brainBurger']);
    expect(RECIPES.skinnedTomatoBurger.cookMs).toBeGreaterThan(300 * 60_000);
  });

  it('never ask for a favorite nobody could be served', () => {
    const state = atLevel(createInitialState(), 10);
    const kinds = () => possibleQuests(state, 'large').map(({ goal }) => goal.kind);
    expect(kinds()).not.toContain('favorites'); // no special loves the Brain Burger
    state.knownRecipes.push('wormHotdog');
    expect(kinds()).toContain('favorites');
  });

  it('the large one never needs the player there', () => {
    const kinds = new Set(
      possibleQuests(presetState('endgame'), 'large').map(({ goal }) => goal.kind),
    );
    expect(kinds).toEqual(new Set(['dish', 'zombies', 'specials', 'favorites']));
  });

  it('ask for more the larger they are and the busier the diner is', () => {
    const zombies = (state: GameState, size: QuestSize) =>
      possibleQuests(state, size).find(({ goal }) => goal.kind === 'zombies')!.need;
    const [early, late] = [presetState('early'), presetState('late')];
    expect(zombies(early, 'medium')).toBeGreaterThan(zombies(early, 'small'));
    expect(zombies(early, 'large')).toBeGreaterThan(zombies(early, 'medium'));
    expect(zombies(late, 'small')).toBeGreaterThan(zombies(early, 'small'));
  });
});

describe('what counts for a quest', () => {
  /** A diner whose three quests ask for `goals`, and how far each then is. */
  function counting(...goals: [QuestGoal, QuestGoal, QuestGoal]) {
    const state = noArrivals(createInitialState());
    QUEST_SIZES.forEach((size, i) => ask(state, size, goals[i]!, 50));
    return { state, have: () => QUEST_SIZES.map((size) => state.quests.onBoard[size].have) };
  }

  it('servings of its dish, and each zombie', () => {
    const { state, have } = counting(
      { kind: 'dish', dish: 'brainBurger' },
      { kind: 'dish', dish: 'fingerFries' },
      { kind: 'zombies' },
    );
    serveCustomer(state, { ...seatZombie(state), kind: 'glutton', servings: 9 });
    expect(have()).toEqual([9, 0, 1]);
  });

  it('specials, and those given their favorite', () => {
    const { state, have } = counting(
      { kind: 'specials' },
      { kind: 'favorites' },
      { kind: 'zombies' },
    );
    serveCustomer(state, seatZombie(state));
    serveCustomer(state, { ...seatZombie(state), look: 'zombie-farmer' });
    serveCustomer(state, { ...seatZombie(state), look: 'zombie-farmer', order: 'wormHotdog' });
    expect(have()).toEqual([2, 1, 3]);
  });

  it('bubbles popped and frenzies set off', () => {
    const { state, have } = counting(
      { kind: 'bubbles' },
      { kind: 'frenzies' },
      { kind: 'zombies' },
    );
    const zombie = seatZombie(state);
    zombie.stage = 'eating';
    state.frenzy.bubbles.push({ id: 1, customerId: zombie.id, kind: 'coin', ageMs: 0 });
    popBubble(state, 1);
    expect(have()).toEqual([1, 0, 0]);
    tick(state);
    fillMeter(state);
    tick(state);
    expect(have()).toEqual([1, 1, 0]);
  });

  it('what was sold while the player was away', () => {
    const { state, have } = counting(
      { kind: 'dish', dish: 'brainBurger' },
      { kind: 'specials' },
      { kind: 'zombies' },
    );
    stockBrainBites(state, 8);
    catchUp(state, 60 * 60_000);
    expect(have()).toEqual([8, 0, 8]);
  });

  it('never more than it asks for, and its end is reported once', () => {
    const { state } = counting({ kind: 'zombies' }, { kind: 'bubbles' }, { kind: 'frenzies' });
    const quest = state.quests.onBoard.small;
    quest.need = 1;
    for (let i = 0; i < 3; i++) serveCustomer(state, seatZombie(state));
    state.customers = [];
    expect(quest.have).toBe(1);
    expect(tick(state)).toEqual([{ kind: 'questDone', quest }]);
    expect(tick(state)).toEqual([]);
  });
});

describe('collecting a quest', () => {
  it('pays a share of the level and puts up another', () => {
    const state = afterTheStory();
    const xp = state.xp;
    const { needed } = levelProgress(state);
    const first = finish(state, 'medium');
    expect(collectQuest(state, 'medium')).toBe(Math.round(needed * 0.12));
    expect(state.xp).toBe(xp + Math.round(needed * 0.12));
    expect(state.quests.onBoard.medium.id).not.toBe(first.id);
    expect(isQuestDone(state.quests.onBoard.medium)).toBe(false);
  });

  it('does nothing before it is done', () => {
    const state = afterTheStory();
    const before = structuredClone(state);
    expect(collectQuest(state, 'small')).toBe(0);
    expect(state).toEqual(before);
  });

  it('pays at least 1 XP, and more for a larger one, at every level', () => {
    for (let level = 1; level <= 30; level++) {
      const [small, medium, large] = QUEST_SIZES.map((size) =>
        questXp({ level, xp: xpForLevel(level) }, size),
      );
      expect(small).toBeGreaterThanOrEqual(1);
      expect(medium).toBeGreaterThan(small!);
      expect(large).toBeGreaterThan(medium!);
    }
  });
});

describe('swapping a quest', () => {
  it('costs coins and brings one that asks for something else', () => {
    const state = afterTheStory();
    const { coins } = state;
    const { goal } = state.quests.onBoard.small;
    expect(swapQuest(state, 'small')).toBe('ok');
    expect(state.coins).toBe(coins - swapPrice(state, 'small'));
    expect(state.quests.onBoard.small.goal).not.toEqual(goal);
  });

  it('is refused for a story quest, one that is done, and without the coins', () => {
    const state = createInitialState();
    expect(swapCheck(state, 'large')).toEqual({ result: 'story' });
    state.coins = swapPrice(state, 'small') - 1;
    expect(swapCheck(state, 'small')).toEqual({ result: 'notEnoughCoins' });
    finish(state, 'small');
    expect(swapCheck(state, 'small')).toEqual({ result: 'done' });
    const before = structuredClone(state);
    for (const size of QUEST_SIZES) swapQuest(state, size);
    expect(state).toEqual(before);
  });
});

describe('the story', () => {
  it('begins with the game, in the place of the large quest', () => {
    const { quests } = createInitialState();
    const { goal, need } = CHAPTERS[0]!;
    expect(quests.onBoard.large).toMatchObject({ chapter: 1, goal, need });
    expect(quests.toTell).toEqual([{ chapter: 1, part: 'before' }]);
  });

  it('goes on when a chapter is collected, once the level for the next is reached', () => {
    const state = createInitialState();
    hearTelling(state);
    finish(state, 'large');
    collectQuest(state, 'large');
    expect(state.quests.onBoard.large.chapter).toBeNull(); // the second begins at level 3
    expect(state.quests.toTell).toEqual([{ chapter: 1, part: 'after' }]);

    atLevel(state, 3);
    finish(state, 'large');
    collectQuest(state, 'large');
    expect(state.quests.onBoard.large.chapter).toBe(2);
    expect(state.quests.toTell.at(-1)).toEqual({ chapter: 2, part: 'before' });
  });

  it('can be followed to its end, every part told once and in order', () => {
    const state = atLevel(createInitialState(), 20);
    const told = [];
    for (let i = 0; i < 10; i++) {
      for (; state.quests.toTell[0]; hearTelling(state)) told.push(state.quests.toTell[0]);
      finish(state, 'large');
      collectQuest(state, 'large');
    }
    expect(told).toEqual(
      CHAPTERS.flatMap((_, i) => [
        { chapter: i + 1, part: 'before' },
        { chapter: i + 1, part: 'after' },
      ]),
    );
    expect(state.quests.chaptersDone).toBe(CHAPTERS.length);
    expect(state.quests.onBoard.large.chapter).toBeNull();
  });

  it('each chapter begins at a higher level than the one before', () => {
    const levels = CHAPTERS.map(({ level }) => level);
    expect(levels).toEqual([...new Set(levels)].sort((a, b) => a - b));
  });
});

describe('a saved board', () => {
  it('loads back, and a broken one is refused', () => {
    const state = presetState('mid');
    expect(deserialize(serialize(state, 0))?.state.quests).toEqual(state.quests);
    for (const breakIt of [
      (s: GameState) => (s.quests.onBoard.small.need = 0),
      (s: GameState) => (s.quests.chaptersDone = 7),
      (s: GameState) => (s.quests.toTell = [{ chapter: 9, part: 'before' }]),
      (s: GameState) => (s.quests.onBoard.small.goal = { kind: 'dish', dish: 'nothing' as never }),
      (s: GameState) => delete (s.quests.onBoard as Partial<GameState['quests']['onBoard']>).large,
    ]) {
      const broken = structuredClone(state);
      breakIt(broken);
      expect(deserialize(serialize(broken, 0))).toBeNull();
    }
  });
});
