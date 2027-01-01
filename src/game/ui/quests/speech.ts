import type { Art } from '../canvasArt';
import { drawText } from '../shelf/font';
import { INK, type Fill, type Rect } from '../shelf/pixels';
import { drawPaper } from '../shop/materials';
import { drawSpeech as drawWords } from '../shop/speech';
import type { Tags } from '../tags';
import type { QuestLayout } from './layout';
import type { QuestMotion } from './questMotion';
import { QUEST_GIVER } from './questWords';

/** Digby's note: what he is saying, with his face on it where he can't stand beside the board. */

const LINE = 10;
const NEXT_ROOM = 16;
const PORTRAIT = { w: 42, x: 36 };

/** Where his words go on the note, and how many lines of them there is room for. */
export function noteLines({ speech, hasPortrait }: Pick<QuestLayout, 'speech' | 'hasPortrait'>) {
  const isLow = speech.h < 40;
  const x = 7 + (hasPortrait ? PORTRAIT.w + 3 : 0);
  const top = isLow ? 5 : 17;
  return { isLow, x, top, w: speech.w - x - 6, most: Math.floor((speech.h + 1 - top) / LINE) };
}

interface SpeechScene {
  context: CanvasRenderingContext2D;
  fill: Fill;
  tags: Tags;
  layout: QuestLayout;
  motion: QuestMotion;
  digby: Art;
}

export function drawSpeech(scene: SpeechScene, onNext: () => void): void {
  const { context, fill, tags, layout, motion, digby } = scene;
  const note = layout.speech;
  const { isLow, x, top, w } = noteLines(layout);
  drawPaper(fill, note);
  if (layout.hasPortrait) drawPortrait(context, fill, digby, note);
  if (!isLow) drawText(fill, QUEST_GIVER, note.x + x, note.y + 5, '#54203f', { bold: true });
  const said = { words: motion.line?.text ?? '', spoken: motion.spoken };
  drawWords(fill, said, note.x + x, note.y + top, w, '#2a1f33', LINE);
  if (!motion.hasMore) return;
  // Never so low that the edge of the screen leaves too little of it to press.
  const lowest = layout.screen.h - NEXT_ROOM;
  const y = Math.min(lowest, note.y + note.h - (layout.hasPortrait || isLow ? 10 : 6));
  const next = { id: 'next', name: 'Next', text: 'Next', bold: true, onPress: onNext };
  tags.text(next, note.x + note.w - 24, y);
}

/** His head and hat in a dark frame at the note's left end. */
function drawPortrait(
  context: CanvasRenderingContext2D,
  fill: Fill,
  digby: Art,
  { x, y, h }: Rect,
): void {
  const [w, high] = [PORTRAIT.w - 2, h - 10];
  fill(x + 4, y + 4, PORTRAIT.w, h - 8, INK);
  fill(x + 5, y + 5, w, high, '#373e5d');
  const from = high < 32 ? 53 : 88 - high;
  context.drawImage(digby, PORTRAIT.x, from, w, high, x + 5, y + 5, w, high);
}
