import type { Side } from '../bookcase/leaves';
import { drawText, wrapText } from '../shelf/font';
import type { Fill, Rect } from '../shelf/pixels';
import { Tags, type Touching } from '../tags';
import { dashes, drawInkRing, drawLines, heading, TEXT, type Kit } from './bookArt';
import { LINE } from './details';

/** What the Settings page shows. */
export interface SettingsShown {
  reducedMotion: boolean;
  /** Reset game was pressed, and it asks whether that is meant. */
  asking: boolean;
}

/** What can be pressed on it. */
export interface SettingsTouch extends Touching {
  onMotion: (reduced: boolean) => void;
  /** Reset game was pressed, or thought better of. */
  onAsk: (asking: boolean) => void;
  onReset: () => void;
}

/** The buttons the keyboard is moved between. */
export const RESET = 'reset';
export const KEEP = 'keep';

const ABOUT_MOTION = 'Pages, books and lights change at once instead of moving.';
const ABOUT_RESET =
  'Start again with an empty diner. Your coins, level, stats and guests go. Settings stay.';
const ASK = "Throw this diner away? It can't be brought back.";
const CHOICES = [
  { id: 'motion-on', name: 'On', reduced: true },
  { id: 'motion-off', name: 'Off', reduced: false },
] as const;
const CHOICE_H = 20;
/** Between the edge of the page and its words. */
const MARGIN = 8;

/** What a screen reader says of it. */
export const settingsWords = ({ reducedMotion, asking }: SettingsShown): string[] =>
  asking ? [ASK] : ['Settings', `Reduced motion is ${reducedMotion ? 'on' : 'off'}`, ABOUT_RESET];

/** Reduced motion on the left and Reset game on the right, or one under the other. */
export function drawSettings(
  fill: Fill,
  { layout: { single } }: Kit,
  settings: SettingsShown,
  side: Side,
  page: Rect,
  touch: SettingsTouch | null,
): void {
  if (!single && side === 'right') {
    heading(fill, page, 'Start over', true);
    return drawReset(fill, page, page.y + 28, settings, touch);
  }
  heading(fill, page, 'Settings', true);
  const y = drawMotion(fill, page, page.y + 26, single ? 2 : 5, settings, touch);
  if (!single) return;
  const left = page.x + MARGIN;
  dashes(fill, left, page.x + page.w - MARGIN, y + 4);
  drawText(fill, 'Start over', left, y + 12, TEXT.name, { bold: true });
  drawReset(fill, page, y + 25, settings, touch);
}

/** Returns where the page goes on under it. `gap` is between its words and the choices. */
function drawMotion(
  fill: Fill,
  page: Rect,
  top: number,
  gap: number,
  { reducedMotion }: SettingsShown,
  touch: SettingsTouch | null,
): number {
  const left = page.x + MARGIN;
  drawText(fill, 'Reduced motion', left, top, TEXT.name, { bold: true });
  let y = drawWords(fill, ABOUT_MOTION, page, top + 13, TEXT.ink) + gap;
  for (const { id, name, reduced } of CHOICES) {
    const chosen = reducedMotion === reduced;
    const color = chosen || touch?.touched.hovered === id ? TEXT.name : TEXT.ink;
    drawBox(fill, left + 2, y + 4, chosen);
    drawText(fill, name, left + 20, y + 6, color, { bold: chosen });
    const row = { x: left - 2, y, w: page.w - 12, h: CHOICE_H };
    if (touch?.touched.focused === id)
      drawInkRing(fill, { x: row.x + 3, y: y + 4, w: row.w - 6, h: CHOICE_H - 8 });
    const spoken = `Reduced motion: ${name.toLowerCase()}${chosen ? ', chosen' : ''}`;
    touch?.tags.press({ id, name: spoken, onPress: () => touch.onMotion(reduced) }, row);
    y += CHOICE_H;
  }
  return y;
}

/** The strokes of a tick, 2 pixels square each. It runs over the edge of its box. */
const TICK = [
  [2, 5],
  [3, 6],
  [4, 7],
  [5, 6],
  [6, 5],
  [7, 3],
  [8, 2],
  [9, 0],
  [10, -1],
  [11, -2],
] as const;

/** A box inked on the paper, ticked in red. */
function drawBox(fill: Fill, x: number, y: number, ticked: boolean): void {
  for (const edge of [0, 10]) {
    fill(x, y + edge, 11, 1, TEXT.ink);
    fill(x + edge, y, 1, 11, TEXT.ink);
  }
  if (ticked) for (const [dx, dy] of TICK) fill(x + dx, y + dy, 2, 2, '#9e2834');
}

function drawReset(
  fill: Fill,
  page: Rect,
  top: number,
  { asking }: SettingsShown,
  touch: SettingsTouch | null,
): void {
  drawWords(fill, asking ? ASK : ABOUT_RESET, page, top, asking ? TEXT.name : TEXT.ink);
  // The tags keep one place, whichever words are over them.
  const y = top + LINE * linesOf(ABOUT_RESET, page).length + 8;
  const tags = touch?.tags ?? new Tags(fill, null);
  const tag = (id: string, text: string, name: string, at: number, onPress?: () => void) =>
    tags.text(
      { id, name, text, bold: id === KEEP, onPress: () => onPress?.() },
      page.x + page.w * at,
      y,
    );
  if (!asking) return tag(RESET, 'Reset game', 'Reset game', 0.5, () => touch?.onAsk(true));
  tag(KEEP, 'Keep my diner', 'Keep my diner', 0.34, () => touch?.onAsk(false));
  tag('reset-yes', 'Reset', 'Reset: throw this diner away', 0.8, touch?.onReset);
}

const linesOf = (text: string, page: Rect): string[] => wrapText(text, page.w - 2 * MARGIN);

/** Returns where the page goes on under them. */
function drawWords(fill: Fill, text: string, page: Rect, top: number, color: string): number {
  const lines = linesOf(text, page);
  drawLines(fill, lines, page.x + MARGIN, top, color);
  return top + LINE * lines.length;
}
