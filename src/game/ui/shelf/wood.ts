import { drawText, textWidth } from './font';
import { GOLD, INK, PAPER, type Feet, type Fill, type Rect } from './pixels';

/**
 * The shelves' woodwork and paper. A shelf is placed by `y`, the top of its front board; its top,
 * seen from slightly above, runs back from there.
 */
const TOP_DEPTH = 8;
const FACE_HEIGHT = 5;
/** Screen pixels to one HUD pixel. */
export const HUD_PIXEL = 2;
/** Every object's lowest pixel lands this far behind the front edge. */
export const STAND_BACK = 2;

export const WOOD = {
  top: '#8a5a32',
  lip: '#b98550',
  face: '#5e3a22',
  dark: '#3b2418',
  nick: '#de7d53',
};

/** Grain on the top (x, y, length) and along the front (x, length). */
const TOP_GRAIN = [
  [4, 2, 11],
  [21, 4, 7],
  [37, 2, 5],
  [52, 3, 14],
  [79, 2, 8],
  [94, 4, 12],
  [118, 2, 6],
] as const;
const FACE_GRAIN = [
  [7, 9],
  [30, 5],
  [47, 11],
  [73, 6],
  [101, 10],
] as const;

/** `free` is the end that isn't against the side of the screen. */
export function drawShelf(fill: Fill, x: number, y: number, w: number, free: 'left' | 'right') {
  const back = y - TOP_DEPTH;
  fill(x - 1, back - 1, w + 2, TOP_DEPTH + FACE_HEIGHT + 2, INK);
  fill(x, back, w, TOP_DEPTH, WOOD.top);
  fill(x, back, w, 1, WOOD.face);
  for (const [dx, dy, length] of TOP_GRAIN)
    if (dx + length < w) fill(x + dx, back + dy, length, 1, WOOD.face);
  fill(x, y, w, FACE_HEIGHT, WOOD.face);
  fill(x, y, w, 1, WOOD.lip);
  fill(x, y + FACE_HEIGHT - 1, w, 1, WOOD.dark);
  for (const [dx, length] of FACE_GRAIN)
    if (dx + length < w) fill(x + dx, y + 2, length, 1, WOOD.dark);
  const end = free === 'left' ? x : x + w - 1;
  fill(end, back, 1, 1, INK);
  fill(end, y + FACE_HEIGHT - 1, 1, 1, INK);
  fill(free === 'left' ? x + 2 : x + w - 4, y + 1, 2, 1, WOOD.nick);
}

/** An iron bracket under a shelf that hangs on nothing else. */
export function drawBracket(fill: Fill, x: number, y: number): void {
  fill(x, y + FACE_HEIGHT + 1, 5, 5, INK);
  fill(x + 1, y + FACE_HEIGHT, 3, 5, '#4c545d');
  fill(x + 1, y + FACE_HEIGHT, 1, 5, '#6c7992');
}

/**
 * The shadow where an object touches its shelf. It follows the object's own bottom edge, so nothing
 * looks as if it floats. `x` is the left of the object's picture, outline included.
 */
export function drawShadow(fill: Fill, feet: Feet, x: number, y: number): void {
  const top = y - STAND_BACK - feet.floor;
  for (const column of feet.columns) {
    const row = Math.min(y - 1, top + column.y + 1);
    fill(x + column.x, row, 3, 1, WOOD.dark);
    if (top + column.y < y - STAND_BACK) fill(x + column.x + 1, row - 1, 2, 1, WOOD.dark);
  }
}

export interface TagLook {
  bold?: boolean;
  pressed?: boolean;
  disabled?: boolean;
}

/** A paper tag hanging on the front of a shelf: what marks something that can be pressed. */
export function drawTag(
  fill: Fill,
  text: string,
  centre: number,
  y: number,
  { bold = false, pressed = false, disabled = false }: TagLook = {},
): void {
  const w = textWidth(text, bold) + 8;
  const x = Math.round(centre - w / 2);
  fill(x, y, w, 13, INK);
  fill(x - 1, y + 1, w + 2, 11, INK);
  fill(x, y + 1, w, 11, disabled ? '#888373' : pressed ? '#d3c1ad' : PAPER);
  fill(x, y + 11, w, 1, disabled ? '#667077' : '#d3c1ad');
  fill(x, y + 1, 1, 2, '#a7a5a3');
  fill(x + w - 2, y + 11, 2, 1, INK);
  drawText(fill, text, x + 4, y + 2, disabled ? '#3a3632' : '#2a1f33', { bold });
}

const STICKERS = {
  /** Something not looked at yet. */
  New: { face: '#d8504a', edge: '#9e2834' },
  /** Something to collect. */
  Done: { face: '#5a7f3a', edge: '#35552f' },
};

/** A sticker, its middle at `centre`. */
export function drawSticker(
  fill: Fill,
  centre: number,
  y: number,
  text: keyof typeof STICKERS = 'New',
): void {
  const { face, edge } = STICKERS[text];
  const w = textWidth(text) + 6;
  const x = Math.round(centre - w / 2);
  fill(x, y, w, 11, INK);
  fill(x - 1, y + 1, w + 2, 9, INK);
  fill(x, y + 1, w, 9, face);
  fill(x, y + 9, w, 1, edge);
  drawText(fill, text, x + 3, y + 2, PAPER);
}

/** The ring round the button the keyboard is on. */
export function drawFocus(fill: Fill, { x, y, w, h }: Rect): void {
  fill(x + 1, y - 2, w - 2, 1, GOLD);
  fill(x + 1, y + h + 1, w - 2, 1, GOLD);
  fill(x - 2, y + 1, 1, h - 2, GOLD);
  fill(x + w + 1, y + 1, 1, h - 2, GOLD);
  for (const left of [x - 1, x + w]) for (const top of [y - 1, y + h]) fill(left, top, 1, 1, GOLD);
}
