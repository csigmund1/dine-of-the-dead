import type { Rect } from '../shelf/pixels';
import type { ItemKind } from '../../../sim/items';
import { textWidth } from '../shelf/font';
import { pageName, PARTS, type Part } from './goods';
import type { Sheet } from './shopMotion';

/** Where everything in the shop stands, in its own pixels, for every size of window. No drawing. */

/** The sizes of the pictures that have a place here (art/final/shop). */
export const SIZES = {
  merchant: { w: 103, h: 102 },
  catalogue: { w: 82, h: 23 },
  blueprint: { w: 71, h: 34 },
  register: { w: 58, h: 54 },
} as const;
/** How far the catalogue's tabs stick out behind it. */
export const TABS_OUT = 4;
/** A tag that can be pressed is this tall (tags.ts). */
export const TAG_HEIGHT = 13;

/** Something to press at the counter, with its tag under it. */
export interface Spot {
  rect: Rect;
  tag: { x: number; y: number };
}
export interface ShopLayout {
  scale: number;
  screen: { w: number; h: number };
  upright: boolean;
  /** The counter's top, from its far edge to its near one. */
  counter: { back: number; front: number };
  /** The middle of the merchant, and the foot of his picture, which lies on the counter. */
  merchant: { x: number; foot: number };
  /** The lamp's foot, or null when there is no room for one. */
  lamp: number | null;
  /** Whether the shop's name hangs at the top. */
  sign: boolean;
  board: Spot;
  staff: Spot;
  blueprint: Spot;
  catalogue: Spot;
  /** The middle of the cash register, or null when there is no room for it. */
  register: number | null;
  note: Rect;
  coins: { x: number; shelf: number };
  close: { x: number; y: number };
}

const under = (rect: Rect, gap: number): Spot => ({
  rect,
  tag: { x: rect.x + rect.w / 2, y: rect.y + rect.h + gap },
});
/** On the counter: its foot just behind the near edge, its tag hanging from the front. */
function onCounter(x: number, front: number, w: number, h: number): Spot {
  const rect = { x: Math.round(x - w / 2), y: front - 3 - h, w, h };
  return { rect, tag: { x, y: front + 1 } };
}

/** `width` and `height` are the window's, in screen pixels. */
export function shopLayout(width: number, height: number): ShopLayout {
  const upright = height > width;
  const [least, most] = upright ? [180, 400] : [420, 195];
  const scale = Math.max(2, Math.min(Math.floor(width / least), Math.floor(height / most)));
  const screen = { w: Math.ceil(width / scale), h: Math.ceil(height / scale) };
  return upright ? uprightLayout(scale, screen) : wideLayout(scale, screen);
}

function wideLayout(scale: number, screen: ShopLayout['screen']): ShopLayout {
  const { w, h } = screen;
  const middle = Math.round(w / 2);
  const spare = h - 195;
  const back = 124 + Math.round(spare * 0.72);
  const front = back + 26;
  /** Too little room beside the merchant for everything: a small phone held sideways. */
  const narrow = w < 400;
  const hung = Math.min(89, back - (narrow ? 38 : 32));
  const top = Math.max(8, Math.round((back - 16 - hung) / 2));
  /** What is left beside the merchant, on a narrow window. */
  const side = middle - 58;
  const [boardW, staffW] = [Math.min(98, side - 6), Math.min(122, side)];
  const noteY = front + 17;
  const noteX = Math.max(60, middle - 146);
  const { catalogue, blueprint } = SIZES;
  return {
    scale,
    screen,
    upright: false,
    counter: { back, front },
    merchant: { x: middle, foot: back + 2 },
    lamp: spare > 0 ? 16 : 6,
    sign: false,
    board: under({ x: Math.min(24, side - 4 - boardW), y: top, w: boardW, h: hung }, 2),
    staff: under(
      { x: w - Math.min(12, side - staffW + 2) - staffW, y: top, w: staffW, h: hung },
      2,
    ),
    blueprint: onCounter(middle - 120, front, blueprint.w, blueprint.h),
    catalogue: onCounter(middle, front, catalogue.w, catalogue.h + TABS_OUT),
    register: narrow ? null : middle + 88,
    note: { x: noteX, y: noteY, w: Math.min(292, w - 64 - noteX), h: h - noteY - 3 },
    // The plan's tag hangs over the left corner on a narrow window, so the coins move across.
    coins: { x: narrow ? w - 32 : 33, shelf: h - 15 },
    close: { x: narrow ? 32 : w - 34, y: h - 20 },
  };
}

/** The boards hang side by side over the merchant's head. On a short window everything closes up. */
function uprightLayout(scale: number, screen: ShopLayout['screen']): ShopLayout {
  const { w, h } = screen;
  const middle = Math.round(w / 2);
  const short = h < 413;
  const back = short ? 200 : 250 + Math.max(0, h - 422);
  const front = back + (short ? 28 : 34);
  const each = Math.min(122, Math.floor((w - 15) / 2));
  const left = Math.floor(w / 2) - 2 - each;
  const hang = (x: number) => under({ x, y: short ? 4 : 26, w: each, h: short ? 84 : 88 }, 2);
  const noteY = front + (short ? 16 : 22);
  const { catalogue, blueprint } = SIZES;
  const noteW = Math.min(292, w - 10);
  return {
    scale,
    screen,
    upright: true,
    counter: { back, front },
    merchant: { x: middle, foot: back + 2 },
    lamp: null,
    sign: !short,
    register: null,
    board: hang(left),
    staff: hang(left + each + 5),
    blueprint: onCounter(40, front, blueprint.w, blueprint.h),
    catalogue: onCounter(middle + 24, front, catalogue.w, catalogue.h + TABS_OUT),
    note: {
      x: Math.floor((w - noteW) / 2),
      y: noteY,
      w: noteW,
      h: Math.min(62, h - 41 - noteY),
    },
    coins: { x: 38, shelf: h - (short ? 14 : 20) },
    close: { x: w - 28, y: h - (short ? 18 : 23) },
  };
}

/** Tall enough for a thumb on phones. */
export const tabHeight = ({ scale }: ShopLayout): number => (scale === 2 ? 19 : 15);

export const isPart = (sheet: Sheet): sheet is Part => (PARTS as readonly Sheet[]).includes(sheet);

/** Where a sheet lies; the catalogue leaves room for its tabs above it. */
export function sheetRect(layout: ShopLayout, sheet: Sheet): Rect {
  const { screen, upright } = layout;
  const tabs = isPart(sheet) ? tabHeight(layout) : 0;
  const w = Math.min(screen.w - 8, 372);
  let h: number;
  if (isPart(sheet)) h = Math.min(screen.h - tabs - 4, upright ? 300 : 184);
  else h = upright ? Math.min(screen.h - 8, 384) : Math.min(screen.h - 6, 222);
  const x = Math.round((screen.w - w) / 2);
  return { x, y: Math.round((screen.h - h - tabs) / 2) + tabs, w, h };
}

/** The room at the top of the left page for the names of the part's pages. */
const PAGE_HEAD = 21;

/** The names of a part's pages along the top of the left one: the middle of each, and its box. */
export function pageNames(sheet: Rect, kinds: readonly ItemKind[]) {
  let x = sheet.x + 7;
  return kinds.map((kind) => {
    const w = textWidth(pageName(kind), true) + 10;
    const rect: Rect = { x, y: sheet.y + 5, w, h: TAG_HEIGHT };
    x += w + 5;
    return { kind, middle: rect.x + Math.round(w / 2), rect };
  });
}

/** How many rows of pictures a page of the catalogue has; there is no height for more. */
const PAGE_ROWS = 2;

/** The catalogue's two pages: what there is, and the room the picked thing stands in. */
export function pagesOf(sheet: Rect, count: number, upright: boolean) {
  const half = upright ? sheet.w : Math.floor(sheet.w / 2);
  const listH = upright ? sheet.h - 116 : sheet.h;
  const columns = Math.ceil(count / PAGE_ROWS);
  const rowH = Math.floor((listH - PAGE_HEAD - 1) / PAGE_ROWS);
  const cellW = Math.floor((half - 8) / columns);
  const cells = Array.from({ length: count }, (_, i): Rect & { middle: number } => {
    const middle = Math.round(sheet.x + 4 + ((i % columns) + 0.5) * cellW);
    const y = sheet.y + PAGE_HEAD + Math.floor(i / columns) * rowH;
    return { middle, x: Math.round(middle - cellW / 2) + 1, y, w: cellW - 2, h: rowH };
  });
  const room: Rect = upright
    ? { x: sheet.x + 6, y: sheet.y + listH + 4, w: 84, h: 82 }
    : { x: sheet.x + half + 10, y: sheet.y + 10, w: half - 20, h: sheet.h - 88 };
  return { half, listH, columns, cells, room };
}

/** The cards on the staff board seen close up: the middle of each, its top and its size. */
export function cardsOf(area: Rect, count: number, upright: boolean) {
  const columns = upright ? 2 : count;
  const rows = Math.ceil(count / columns);
  const h = Math.min(upright ? 124 : 128, Math.floor((area.h - 34) / rows) - 8);
  const [stepX, stepY] = [Math.floor((area.w - 20) / columns), Math.floor((area.h - 30) / rows)];
  const w = Math.min(76, stepX - 4);
  const middle = Math.round(area.x + area.w / 2);
  const places = Array.from({ length: count }, (_, i) => ({
    x: Math.round(middle + ((i % columns) - (columns - 1) / 2) * stepX),
    y: Math.round(area.y + 24 + (Math.floor(i / columns) + 0.5) * stepY - h / 2),
  }));
  return { w, h, places };
}

/** How tall the order slip at the foot of the plan and the staff board is. */
export const slipHeight = (upright: boolean): number => (upright ? 74 : 38);
