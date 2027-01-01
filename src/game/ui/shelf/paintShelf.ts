import type { BookId } from '../../../sim/books';
import type { ShelfBook } from '../../../sim/cookbook';
import type { BellStatus } from '../../../sim/dinnerBell';
import { formatClock, shortCoins } from '../../format';
import { drawText, textWidth } from './font';
import { BOOKEND, LOOSE_COIN } from './objects';
import { BOOK_PIXELS, parcelPixels } from './spines';
import {
  drawPixels,
  feetOf,
  GOLD,
  grayed,
  INK,
  outlined,
  PAPER,
  widthOf,
  type Feet,
  type Fill,
  type Pixels,
  type Rect,
} from './pixels';
import {
  drawBracket,
  drawFocus,
  drawShadow,
  drawShelf,
  drawSticker,
  drawTag,
  STAND_BACK,
  type TagLook,
} from './wood';

/**
 * What stands on the HUD's shelves and where, in HUD pixels (docs/plans/hud-baseline.md, "The
 * shelf"). The left picture is kept in the bottom left corner of the screen, the right one in the
 * bottom right.
 */
export type ShelfButton = 'cook' | 'shop' | 'edit' | 'brains' | 'bell' | 'guests' | 'quests';

/** The art that comes as files, without outlines (the coin stack keeps its own). */
export interface ShelfArt {
  brain: Pixels;
  bell: Pixels;
  bag: Pixels;
  sign: Pixels;
  signOn: Pixels;
  /** Digby's hat, on a shelf of its own (questShelf.ts). */
  topHat: Pixels;
  coins: Pixels;
}

export interface Parcel {
  book: BookId;
  /** Not looked at yet: it wears a New sticker. */
  isNew: boolean;
}

export interface ShelfStatus {
  coins: number;
  /** Brains to spend. */
  brains: number;
  /** The books owned. */
  books: readonly ShelfBook['id'][];
  /** A book on sale, standing beside them in its paper. */
  parcel: Parcel | null;
  /** The bookcase is open, so the books are in it. */
  booksOut: boolean;
  editing: boolean;
  /** Null until the player has one. */
  bell: BellStatus | null;
}

/** What the player is doing to a button. */
export interface Touch {
  hovered: ShelfButton | null;
  pressed: ShelfButton | null;
  focused: ShelfButton | null;
}

export const RIGHT = { w: 142, h: 142 };
export const LEFT = { w: 140, h: 110 };

/** The top of each front board. */
const LOW_RIGHT = RIGHT.h - 14;
const BRAIN_SHELF = RIGHT.h - 69;
const COIN_SHELF = RIGHT.h - 115;
const LOW_LEFT = LEFT.h - 14;
/** The two upper shelves start here and run off the screen. */
const UPPER_X = RIGHT.w - 62;
const UPPER_CENTRE = RIGHT.w - 32;

/** What can be pressed: the object and its tag. */
export const BUTTON_RECTS: Readonly<Record<Exclude<ShelfButton, 'quests'>, Rect>> = {
  cook: { x: 81, y: 89, w: 57, h: 51 },
  shop: { x: 43, y: 82, w: 34, h: 58 },
  edit: { x: 9, y: 87, w: 31, h: 42 },
  brains: { x: 85, y: 41, w: 50, h: 43 },
  bell: { x: 90, y: 60, w: 39, h: 48 },
  guests: { x: 6, y: 12, w: 75, h: 96 },
};

/** The coins and their number: shown, never pressed. */
export const COINS_RECT: Rect = { x: 85, y: 5, w: 50, h: 33 };

/** Where the jar stands: its canvas's left edge, and the shelf under it. */
export const JAR = { x: -1, shelf: LOW_LEFT };

/** The row their feet are in. */
export const BOOKS_FLOOR = LOW_RIGHT - STAND_BACK;

/** Books this few leave room for a bookend. */
const SHORT_ROW = 4;

interface ObjectLook {
  /** The colour of its outline. */
  outline?: string;
  /** Pixels up from the shelf (down when negative). */
  lift?: number;
  disabled?: boolean;
}

/** Draws an object standing on the shelf at `shelf`, without its shadow. */
export function drawObject(
  fill: Fill,
  pixels: Pixels,
  x: number,
  shelf: number,
  { outline = INK, lift = 0, disabled = false }: ObjectLook = {},
): void {
  const y = shelf - STAND_BACK - pixels.length - lift;
  drawPixels(fill, outlined(disabled ? grayed(pixels) : pixels, outline), x - 1, y - 1);
}

export const shade = (fill: Fill, pixels: Pixels, x: number, shelf: number): void =>
  drawShadow(fill, feetOf(outlined(pixels)), x - 1, shelf);

/** How a touched object looks: lifted with a pale edge, or pushed down. */
export function touchLook(button: ShelfButton, { hovered, pressed }: Touch): ObjectLook {
  if (pressed === button) return { lift: -1 };
  return hovered === button ? { lift: 1, outline: PAPER } : {};
}

/** An object that is a button by itself, with its shadow and tag. */
function drawButton(
  fill: Fill,
  button: keyof typeof BUTTON_RECTS,
  pixels: Pixels,
  shelf: number,
  touch: Touch,
  label?: string,
  look: ObjectLook = touchLook(button, touch),
): void {
  const { x, w } = BUTTON_RECTS[button];
  const left = Math.round(x + w / 2 - widthOf(pixels) / 2);
  shade(fill, pixels, left, shelf);
  drawObject(fill, pixels, left, shelf, look);
  if (label) drawTag(fill, label, x + w / 2, shelf, tagLook(button, touch, look));
}

export const tagLook = (button: ShelfButton, touch: Touch, look: ObjectLook = {}): TagLook => ({
  bold: button === 'cook',
  pressed: touch.pressed === button,
  disabled: look.disabled ?? false,
});

/** Where each thing in the row of books stands: the books owned, the parcel, then a bookend. */
export function bookRow({ books, parcel }: Pick<ShelfStatus, 'books' | 'parcel'>): {
  id: ShelfBook['id'] | null;
  pixels: Pixels;
  at: number;
}[] {
  const { x, w } = BUTTON_RECTS.cook;
  const row: { id: ShelfBook['id'] | null; pixels: Pixels }[] = books.map((id) => ({
    id,
    pixels: BOOK_PIXELS[id],
  }));
  if (parcel) row.push({ id: parcel.book, pixels: parcelPixels(parcel.book) });
  if (row.length <= SHORT_ROW) row.push({ id: null, pixels: BOOKEND });
  const total = row.reduce((width, { pixels }) => width + widthOf(pixels) + 1, -1);
  let left = Math.round(x + (w - total) / 2);
  return row.map((book) => {
    const at = left;
    left += widthOf(book.pixels) + 1;
    return { ...book, at };
  });
}

/** The row of books; hovering pulls one up out of it. `parcelLift` is how high the parcel is. */
function drawBooks(fill: Fill, status: ShelfStatus, touch: Touch, parcelLift: number): void {
  const row = bookRow(status);
  const books = row.filter(({ id }) => id !== null).length;
  if (!status.booksOut) {
    for (const { pixels, at } of row) shade(fill, pixels, at, LOW_RIGHT);
    row.forEach(({ id, pixels, at }, i) => {
      const pulled =
        touch.hovered === 'cook' && !touch.pressed && i === Math.min(SHORT_ROW, books) - 1;
      const hop = id === status.parcel?.book ? parcelLift : 0;
      const pushed = touch.pressed === 'cook' && id !== null ? 1 : 0;
      const lift = (pulled ? 4 : 0) + hop - pushed;
      drawObject(fill, pixels, at, LOW_RIGHT, pulled ? { lift, outline: PAPER } : { lift });
      if (id === status.parcel?.book && status.parcel?.isNew)
        drawSticker(
          fill,
          Math.min(at + widthOf(pixels) / 2 + 4, RIGHT.w - 13),
          LOW_RIGHT - 7 - pixels.length - lift,
        );
    });
  }
  const { x, w } = BUTTON_RECTS.cook;
  drawTag(fill, 'Cook', x + w / 2, LOW_RIGHT, tagLook('cook', touch));
}

/** Display only, so the total is painted on the shelf rather than on a paper tag. */
function drawCoins(fill: Fill, stack: Pixels, coins: number): void {
  const x = UPPER_CENTRE - 14;
  const feet = feetOf(stack);
  drawShadow(fill, feet, x, COIN_SHELF);
  drawPixels(fill, stack, x, COIN_SHELF - STAND_BACK - feet.floor);
  shade(fill, LOOSE_COIN, UPPER_CENTRE + 9, COIN_SHELF);
  drawObject(fill, LOOSE_COIN, UPPER_CENTRE + 9, COIN_SHELF);
  const total = shortCoins(coins);
  const left = Math.round(UPPER_CENTRE - textWidth(total, true) / 2);
  drawText(fill, total, left, COIN_SHELF + 2, GOLD, { bold: true, outline: INK });
}

const brainsLabel = (brains: number): string =>
  brains === 0 ? 'Brains' : `${brains} ${brains === 1 ? 'pt' : 'pts'}`;

export function paintRight(
  fill: Fill,
  art: ShelfArt,
  status: ShelfStatus,
  touch: Touch,
  parcelLift = 0,
): void {
  drawShelf(fill, 4, LOW_RIGHT, RIGHT.w, 'left');
  for (const shelf of [BRAIN_SHELF, COIN_SHELF]) {
    drawShelf(fill, UPPER_X, shelf, 66, 'left');
    drawBracket(fill, UPPER_X + 8, shelf);
    drawBracket(fill, RIGHT.w - 9, shelf);
  }
  drawButton(fill, 'shop', art.bag, LOW_RIGHT, touch, 'Shop');
  drawButton(fill, 'edit', status.editing ? art.signOn : art.sign, LOW_RIGHT, touch);
  drawButton(fill, 'brains', art.brain, BRAIN_SHELF, touch, brainsLabel(status.brains));
  drawCoins(fill, art.coins, status.coins);
  drawBooks(fill, status, touch, parcelLift); // last: a hopping parcel reaches over the tag above
  drawFocused(fill, touch, ['cook', 'shop', 'edit', 'brains']);
}

/** The left shelf without its jar, which is drawn on its own canvas over this one. */
export function paintLeft(
  fill: Fill,
  art: ShelfArt,
  jarFeet: Feet,
  bell: BellStatus | null,
  touch: Touch,
): void {
  drawShelf(fill, -4, LOW_LEFT, bell ? 140 : 84, 'right');
  drawShadow(fill, jarFeet, JAR.x, LOW_LEFT);
  const { x, w } = BUTTON_RECTS.guests;
  drawTag(fill, 'Guests', x + w / 2, LOW_LEFT, tagLook('guests', touch));
  drawFocused(fill, touch, ['guests']);
  if (!bell) return;
  const look: ObjectLook =
    bell.state === 'cooldown'
      ? { disabled: true }
      : bell.state === 'rush'
        ? { outline: GOLD }
        : touchLook('bell', touch);
  const label = bell.state === 'ready' ? 'Ring' : formatClock(bell.leftMs);
  drawButton(fill, 'bell', art.bell, LOW_LEFT, touch, label, look);
  drawFocused(fill, touch, ['bell']);
}

/** How far a touched jar is up from its place on the shelf; down when negative. */
export const jarLift = (touch: Touch): number => touchLook('guests', touch).lift ?? 0;

/** Goes over the jar: a New sticker while someone in the scrapbook has not been looked at. */
export function paintOverJar(fill: Fill, hasNewGuest: boolean): void {
  if (hasNewGuest) drawSticker(fill, 64, 6);
}

function drawFocused(
  fill: Fill,
  { focused }: Touch,
  here: readonly (keyof typeof BUTTON_RECTS)[],
): void {
  for (const button of here) if (button === focused) drawFocus(fill, BUTTON_RECTS[button]);
}
