import { describe, expect, it } from 'vitest';
import { CHAPTERS, QUEST_KINDS, type Quest } from '../../../sim/quests';
import { drawText } from '../shelf/font';
import { idleLine, paidLine, questTask, questTitle, swappedLine, tellingLines } from './questWords';

const quest = (over: Partial<Quest>): Quest => ({
  id: 1,
  goal: { kind: 'zombies' },
  need: 5,
  have: 0,
  chapter: null,
  isReported: false,
  ...over,
});

describe('what the notices say', () => {
  it.each([
    [{ kind: 'dish', dish: 'wormHotdog' }, 80, 'Serve 80 Worm Hotdog'],
    [{ kind: 'zombies' }, 400, 'Serve 400 zombies'],
    [{ kind: 'specials' }, 25, 'Feed 25 specials'],
    [{ kind: 'favorites' }, 3, 'Feed 3 specials their favorite'],
    [{ kind: 'bubbles' }, 5, 'Pop 5 bubbles'],
    [{ kind: 'frenzies' }, 1, 'Set off a frenzy'],
    [{ kind: 'frenzies' }, 4, 'Set off 4 frenzies'],
  ] as const)('%j, %i: %s', (goal, need, words) => {
    expect(questTask({ goal, need })).toBe(words);
  });

  it('a chapter has its own title; the others take turns', () => {
    expect(questTitle(quest({ chapter: 1 }))).toBe('The first wake');
    expect(questTitle(quest({ id: 1 }))).not.toBe(questTitle(quest({ id: 2 })));
  });
});

it('every chapter has something to say before and after, and the font can write all of it', () => {
  const lines = CHAPTERS.flatMap((_, i) =>
    (['before', 'after'] as const).flatMap((part) => {
      const told = tellingLines({ chapter: i + 1, part });
      expect(told.length).toBeGreaterThan(0);
      return told;
    }),
  );
  const titles = [
    ...CHAPTERS.map((_, i) => questTitle(quest({ chapter: i + 1 }))),
    ...QUEST_KINDS.flatMap((kind) =>
      [0, 1, 2, 3].map((id) =>
        questTitle(quest({ id, goal: kind === 'dish' ? { kind, dish: 'brainBurger' } : { kind } })),
      ),
    ),
  ];
  const said = [0, 1, 2].flatMap((n) => [idleLine(n), paidLine(n), swappedLine(n)]);
  for (const text of [...lines, ...titles, ...said])
    expect(() => drawText(() => {}, text, 0, 0, '#000000')).not.toThrow();
});
