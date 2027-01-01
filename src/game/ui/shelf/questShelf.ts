import type { QuestMark } from '../quests/status';
import { drawObject, shade, tagLook, touchLook, type Touch } from './paintShelf';
import { outlined, widthOf, type Fill, type Pixels, type Rect } from './pixels';
import { drawBracket, drawFocus, drawShelf, drawSticker, drawTag } from './wood';

/**
 * The little shelf with Digby's hat, which opens the quest board: over the jar, or under it on an
 * upright phone (shelf.css puts it there).
 */
export const QUEST_SHELF = { w: 72, h: 80 };
const SHELF = 60;
const WIDE = 62;
/** Beside the right-hand shelf there is less room, down to what the hat needs. */
const BESIDE = { most: 54, least: 44 };
/** How much of an upright phone the right-hand shelf takes, and some air. */
const RIGHT_SIDE = 141;

export interface QuestShelf {
  /** It hangs over the jar, on brackets. */
  hangs: boolean;
  w: number;
  middle: number;
  /** What can be pressed: the hat and its tag. */
  rect: Rect;
}

/** `screenW` is the window's width in HUD pixels. */
export function questShelf(screenW: number, isUnderJar: boolean): QuestShelf {
  const room = Math.floor(screenW) - RIGHT_SIDE;
  const w = isUnderJar ? Math.max(BESIDE.least, Math.min(BESIDE.most, room)) : WIDE;
  const middle = isUnderJar ? w >> 1 : 30;
  return { hangs: !isUnderJar, w, middle, rect: { x: 0, y: SHELF - 56, w, h: 73 } };
}

export function paintQuestShelf(
  fill: Fill,
  { hangs, w, middle, rect }: QuestShelf,
  hat: Pixels,
  mark: QuestMark | null,
  touch: Touch,
): void {
  drawShelf(fill, 0, SHELF, w, 'right');
  if (hangs) for (const x of [6, w - 12]) drawBracket(fill, x, SHELF);
  const left = middle - (widthOf(hat) >> 1);
  const look = touchLook('quests', touch);
  shade(fill, hat, left, SHELF);
  drawObject(fill, hat, left, SHELF, look);
  drawTag(fill, 'Quests', middle, SHELF, tagLook('quests', touch));
  const top = SHELF - 2 - outlined(hat).length;
  if (mark) drawSticker(fill, w - (hangs ? 10 : 13), top - 3, mark);
  if (touch.focused === 'quests') drawFocus(fill, { ...rect, x: 2, w: w - 2 });
}
