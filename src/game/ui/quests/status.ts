import {
  isQuestDone,
  QUEST_SIZES,
  questXp,
  swapCheck,
  swapPrice,
  type Quest,
  type QuestSize,
  type SwapResult,
  type Telling,
} from '../../../sim/quests';
import type { GameState } from '../../../sim/state';

/** A quest as its notice shows it. */
export interface Notice {
  size: QuestSize;
  quest: Quest;
  xp: number;
  swap: { price: number; result: SwapResult };
}

/** Everything the quest board shows. */
export interface QuestStatus {
  coins: number;
  notices: readonly Notice[];
  /** What Digby has not told yet, oldest first. */
  toTell: readonly Telling[];
}

export const questStatusOf = (state: GameState): QuestStatus => ({
  coins: state.coins,
  toTell: [...state.quests.toTell],
  notices: QUEST_SIZES.map((size) => ({
    size,
    quest: { ...state.quests.onBoard[size] },
    xp: questXp(state, size),
    swap: { price: swapPrice(state, size), result: swapCheck(state, size).result },
  })),
});

/** The sticker on the hat: Digby has something to say, or a quest is waiting to be collected. */
export type QuestMark = 'New' | 'Done';

export function questMark({ quests }: GameState): QuestMark | null {
  if (quests.toTell.length > 0) return 'New';
  return QUEST_SIZES.some((size) => isQuestDone(quests.onBoard[size])) ? 'Done' : null;
}

/** Digby has not introduced himself yet: the notices go up once he has. */
export const isFirstMeeting = ({ toTell }: Pick<QuestStatus, 'toTell'>): boolean =>
  toTell[0]?.chapter === 1 && toTell[0].part === 'before';
