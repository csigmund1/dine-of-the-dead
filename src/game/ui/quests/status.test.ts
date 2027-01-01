import { expect, it } from 'vitest';
import { finishQuests, hearTelling, swapPrice } from '../../../sim/quests';
import { createInitialState } from '../../../sim/state';
import { isFirstMeeting, questMark, questStatusOf } from './status';

it('the hat says New while there is something to tell, then Done while a quest can be collected', () => {
  const state = createInitialState();
  finishQuests(state);
  expect(questMark(state)).toBe('New');
  expect(isFirstMeeting(questStatusOf(state))).toBe(true);
  hearTelling(state);
  expect(questMark(state)).toBe('Done');
  expect(isFirstMeeting(questStatusOf(state))).toBe(false);
  for (const quest of Object.values(state.quests.onBoard)) quest.have = 0;
  expect(questMark(state)).toBeNull();
});

it('the notices are as the quests were when they were looked up, small to large', () => {
  const state = createInitialState();
  const { notices } = questStatusOf(state);
  finishQuests(state);
  expect(notices.map(({ size }) => size)).toEqual(['small', 'medium', 'large']);
  expect(notices.map(({ quest }) => quest.have)).toEqual([0, 0, 0]);
  expect(notices.map(({ swap }) => swap.result)).toEqual(['ok', 'ok', 'story']);
  expect(notices[0]!.swap.price).toBe(swapPrice(state, 'small'));
});
