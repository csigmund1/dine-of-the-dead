import { describe, expect, it } from 'vitest';
import {
  CHAPTERS,
  possibleQuests,
  QUEST_SIZES,
  questXp,
  swapPrice,
  type Quest,
} from '../../../sim/quests';
import { RECIPE_IDS } from '../../../sim/recipes';
import { presetState } from '../../../sim/presets';
import { textWidth, wrapText } from '../shelf/font';
import type { Rect } from '../shelf/pixels';
import { overlap } from '../testRects';
import { WINDOWS } from '../testWindows';
import { questLayout } from './layout';
import { noticeText } from './notice';
import { idleLine, paidLine, shortOfCoins, swappedLine, tellingLines } from './questWords';
import { noteLines } from './speech';
import type { Notice } from './status';

/** Notices of everything that can be asked in the richest diner, where the numbers are longest. */
const NOTICES: Notice[] = (() => {
  const state = presetState('endgame');
  state.knownRecipes = [...RECIPE_IDS];
  const blank = { have: 0, isReported: false };
  return QUEST_SIZES.flatMap((size) => {
    const rest = {
      size,
      xp: questXp(state, size),
      swap: { price: swapPrice(state, size), result: 'ok' as const },
    };
    const ordinary = possibleQuests(state, size).flatMap((ask) =>
      [0, 1, 2, 3].map((id): Quest => ({ ...ask, ...blank, id, chapter: null })),
    );
    const story = CHAPTERS.map(({ goal, need }, i): Quest => ({
      goal,
      need,
      ...blank,
      id: 1,
      chapter: i + 1,
    }));
    const quests = size === 'large' ? [...ordinary, ...story] : ordinary;
    return quests.map((quest) => ({ ...rest, quest }));
  });
})();

describe.each(WINDOWS)('the board in a window of %i by %i', (width, height) => {
  const layout = questLayout(width, height);
  const { screen, sheets, board, speech, close } = layout;
  const closeTag: Rect = { x: close.x - 18, y: close.y, w: 36, h: 13 };

  it('has everything on the screen, and nothing over anything else', () => {
    for (const rect of [board, ...sheets, speech, closeTag]) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(screen.w);
      expect(rect.y + rect.h).toBeLessThanOrEqual(screen.h);
    }
    // A sheet's tag hangs 7 px below it, and can be pressed 6 px further.
    const papers = sheets.map((rect) => ({ ...rect, h: rect.h + 7 }));
    const all = [...papers, speech, closeTag];
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
  });

  it('has room on its sheets for every quest there can be', () => {
    for (const notice of NOTICES) {
      for (const sheet of sheets) {
        const text = noticeText(notice, sheet, layout.sheetLook);
        const what = `${text.title.join(' ')} / ${text.task.join(' ')}`;
        expect(text.textH, what).toBeLessThanOrEqual(text.room + 1);
        for (const line of text.title)
          expect(textWidth(line, true)).toBeLessThanOrEqual(text.width);
        for (const line of text.task) expect(textWidth(line)).toBeLessThanOrEqual(text.width);
        const head = textWidth(text.label.text, text.label.bold) + textWidth(text.pay, true) + 4;
        expect(head, `${text.label.text} ${text.pay}`).toBeLessThanOrEqual(text.inside);
      }
    }
  });

  it('has room on his note for all Digby says', () => {
    const { w, most } = noteLines(layout);
    const story = CHAPTERS.flatMap((_, i) =>
      (['before', 'after'] as const).flatMap((part) => tellingLines({ chapter: i + 1, part })),
    );
    const said = [0, 1, 2].flatMap((n) => [idleLine(n), paidLine(n), swappedLine(n)]);
    for (const text of [...story, ...said, shortOfCoins(1350, 1349)])
      expect(wrapText(text, w).length, text).toBeLessThanOrEqual(most);
  });
});

it('Digby stands beside the board where there is room, and is on his note where there is not', () => {
  expect(questLayout(1280, 720).digby).not.toBeNull();
  expect(questLayout(844, 390).digby).not.toBeNull();
  for (const [w, h] of [
    [390, 844],
    [667, 375],
  ] as const)
    expect(questLayout(w, h)).toMatchObject({ digby: null, hasPortrait: true });
});
