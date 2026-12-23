import './bookcase.css';
import { BOOKS, type BookId } from '../../../sim/books';
import { isOwned, type CookbookEntry, type ShelfBook } from '../../../sim/cookbook';
import type { StationKind } from '../../../sim/items';
import { SHOP } from '../../../sim/catalog';
import { SECRET_BOOK, SECRET_BOOK_ID, SECRET_DISH_IDS } from '../../../sim/secretDishes';
import { formatCoins } from '../../format';
import { fillOn, picture, type Art } from '../canvasArt';
import { contextOf, el } from '../dom';
import { clamp, easeInOut, easeOut, lerp } from '../motion';
import { COIN, drawText, textWidth } from '../shelf/font';
import { hopHeight } from '../shelf/hop';
import { bookRow, BOOKS_FLOOR, BUTTON_RECTS, RIGHT, type ShelfStatus } from '../shelf/paintShelf';
import { GOLD, INK, PAPER, type Fill, type Rect } from '../shelf/pixels';
import { drawFocus, drawSticker, HUD_PIXEL } from '../shelf/wood';
import { loadBookcaseArt, type BookcaseArt } from './bookcaseArt';
import { drawTurnedBook, HINGE, turnedWidth } from './bookDrawing';
import { BookcaseMotion } from './bookcaseMotion';
import {
  CASE_MARGIN,
  casePicture,
  drawBookend,
  drawFootShadow,
  drawGap,
  drawSmallCase,
  drawStand,
  fullyDrawn,
  SHELF_DEPTH,
  shelfPicture,
  type CaseShape,
} from './casework';
import { spreadCount, type DishRow } from './dishRows';
import { HitLayer } from './hitLayer';
import {
  BOOK_HEIGHT,
  caseLayout,
  caseRect,
  CROWN,
  footOnShelf,
  footOnStand,
  type BookPlace,
  type CaseLayout,
} from './layout';
import { cookId, dishHop, OpenBook, pageText, type OpenBookStatus } from './openBook';
import {
  drawKnock,
  drawUnwrapping,
  knockFrame,
  labelArt,
  parcelFront,
  parcelSide,
  UNWRAP_OPENS,
} from './parcelArt';
import { BOOK_COLORS, drawPlainSpine, drawPriceLabel, SPINE_WIDTH } from './spineArt';
import { Tags } from './tags';

/** What the bookcase shows. */
export interface BookcaseStatus {
  level: number;
  coins: number;
  /** The books owned and on sale, in order. */
  shelf: readonly ShelfBook[];
  /** The row of books on the HUD, which the case grows out of. */
  hud: Pick<ShelfStatus, 'books' | 'parcel'>;
  /** The stove or oven the player tapped, if they did. */
  station: StationKind | null;
  /** A book's dishes, in order. */
  dishes: (id: ShelfBook['id']) => DishRow[];
}

export interface BookcaseActions {
  onBuyBook: (id: BookId) => void;
  onCookDish: (entry: CookbookEntry) => void;
}

/** A book as it is drawn now. */
interface Placed {
  id: ShelfBook['id'];
  book: ShelfBook;
  place: BookPlace;
  /** How far out of the row it is. */
  out: number;
  turned: number;
  x: number;
  w: number;
  foot: number;
}

const SHADOW = 0.42;
/** The part of opening a book in which its cover swings over; then it grows to full size. */
const SWING = 0.45;
/** The words under the shelf need this much of the base board. */
const ROOM_FOR_WORDS = 15;

/**
 * The cookbook: a bookcase that grows out of the HUD's row of books. The chosen book comes out of
 * the row and stands beside it; it opens in front of the case. Everything is drawn on one canvas,
 * with real buttons over what can be pressed (hitLayer.ts).
 */
export class BookcaseView {
  private readonly canvas = el('canvas', { className: 'bookcase-canvas', 'aria-hidden': 'true' });
  private readonly dialog = el('div', {
    className: 'bookcase',
    role: 'dialog',
    'aria-label': 'Cookbook',
    tabindex: '-1',
  });
  private readonly words = el('p', { className: 'visually-hidden' });
  private readonly hits: HitLayer;
  private readonly motion = new BookcaseMotion();
  private readonly stillness = window.matchMedia('(prefers-reduced-motion: reduce)');
  private art: BookcaseArt | null = null;
  private open: OpenBook | null = null;
  /** Counts the dishes' pictures as they load, to draw again with each. */
  private dishesLoaded = 0;
  private lastMs = 0;
  private drawn = '';
  /** Parcels the player has had on the stand; the others hop and wear a sticker. */
  private readonly tried = new Set<ShelfBook['id']>();
  /** The parcel being paid for, until it is owned. */
  private buying: BookId | null = null;
  private hopping: { id: string; sinceMs: number } | null = null;
  private readonly made = new Map<string, Art>();
  private returnFocus: HTMLElement | null = null;
  /** What was last shown, for the keyboard. */
  private status: BookcaseStatus | null = null;
  /** The open book's dishes. */
  private openRows: DishRow[] = [];

  constructor(
    private readonly parent: HTMLElement,
    private readonly actions: BookcaseActions,
  ) {
    this.dialog.append(this.words);
    this.hits = new HitLayer(this.dialog);
    window.addEventListener('keydown', this.onKey);
    void loadBookcaseArt(() => {
      this.dishesLoaded++;
      this.open?.forget();
    }).then((art) => {
      this.art = art;
      this.open = new OpenBook(art);
    });
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.canvas.remove();
    this.dialog.remove();
  }

  /** Whether any of it is on screen: its books are then not on the HUD. */
  get isUp(): boolean {
    return this.motion.grown > 0;
  }

  /** Whether it is full size, with every book in sight. */
  get isWhole(): boolean {
    return this.motion.grown >= 1;
  }

  get isOpen(): boolean {
    return this.motion.phase !== 'closed';
  }

  show(): void {
    if (this.isOpen) return;
    this.motion.show();
    this.returnFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.parent.append(this.canvas, this.dialog);
    this.dialog.focus({ preventScroll: true });
  }

  /** Gives the screen back at once; the picture of it shrinks back into the HUD's shelf. */
  close(): void {
    if (!this.isOpen) return;
    this.motion.close();
    this.buying = null;
    if (this.dialog.contains(document.activeElement)) this.returnFocus?.focus();
    this.dialog.remove();
  }

  /** Moves and draws it; called every frame. */
  update(status: BookcaseStatus, nowMs: number): void {
    const ms = clamp(nowMs - this.lastMs, 0, 50);
    this.lastMs = nowMs;
    if (!this.art || !this.open || (!this.isOpen && !this.isUp)) return;
    const wasUp = this.isUp;
    this.motion.step(
      ms,
      status.shelf.map(({ id }) => id),
      this.stillness.matches,
    );
    if (wasUp && !this.isUp && !this.isOpen) {
      this.canvas.remove();
      this.drawn = '';
      return;
    }
    this.finishBuying(status);
    this.draw(this.art, this.open, status, nowMs);
  }

  /** The paper comes off once the book is the player's. */
  private finishBuying({ shelf }: BookcaseStatus): void {
    const { buying } = this;
    const bought = shelf.find(({ id }) => id === buying);
    if (!buying || !bought || !isOwned(bought)) return;
    this.buying = null;
    if (!this.stillness.matches) this.motion.unwrap(buying);
  }

  private pick(id: ShelfBook['id'] | undefined): void {
    if (!id) return;
    this.tried.add(id);
    this.motion.pick(id);
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.isOpen || event.defaultPrevented || !this.status) return;
    const { shelf, dishes } = this.status;
    const { motion } = this;
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : null;
    if (by) {
      const at = shelf.findIndex(({ id }) => id === motion.selected);
      if (motion.phase === 'book' && motion.selected)
        motion.turnPage(by, spreadCount(dishes(motion.selected).length), this.stillness.matches);
      else if (motion.choosing) this.pick(shelf[at + by]?.id);
    } else if (event.key === 'Escape') {
      if (motion.phase === 'book') motion.back();
      else this.close();
    } else if (event.key === 'Enter' && event.target === this.dialog) {
      const book = shelf.find(({ id }) => id === motion.selected);
      if (book && isOwned(book)) motion.openBook();
    } else return;
    event.preventDefault();
  };

  // --- Drawing ---

  private draw(art: BookcaseArt, open: OpenBook, status: BookcaseStatus, nowMs: number): void {
    this.status = status;
    const { motion } = this;
    const { innerWidth, innerHeight } = window;
    const book = this.openStatus(status);
    // Drawn again only when something it shows has changed.
    const drawn = JSON.stringify([
      [innerWidth, innerHeight, this.dishesLoaded],
      [status.level, status.coins, status.shelf, status.station, book],
      [motion.phase, motion.grown, motion.opened, motion.selected, motion.spread],
      [motion.turn, motion.unwrapping, status.shelf.map(({ id }) => motion.outOf(id))],
      [this.hits.touched, this.knock(status), this.hop(status, nowMs), this.dishHop(nowMs)],
    ]);
    if (drawn === this.drawn) return;
    this.drawn = drawn;

    const spines = status.shelf.map(({ id }) => SPINE_WIDTH[id]);
    const layout = caseLayout(innerWidth, innerHeight, spines);
    const context = this.cleared(layout);
    const fill = fillOn(context);
    if (motion.grown < 1) {
      this.drawGrowing(context, fill, art, status, layout);
      this.hits.sync([], layout, layout);
      this.frame(layout);
      return;
    }
    const placed = this.places(art, status, layout);
    let tags = new Tags(fill, this.hits.touched);
    this.drawCase(context, fill, art, status, layout, placed, nowMs, tags);
    if (motion.opened > 0 && book) {
      tags = new Tags(fill, this.hits.touched); // the case behind can't be pressed
      this.drawOpenBook(context, fill, art, open, book, layout, placed, nowMs, tags);
    }
    const box = this.frame(layout);
    this.hits.sync(this.isOpen ? tags.hits : [], box, layout);
    this.describe(status, book);
  }

  private cleared({ screen, scale }: CaseLayout): CanvasRenderingContext2D {
    const { canvas } = this;
    if (canvas.width !== screen.w || canvas.height !== screen.h) {
      Object.assign(canvas, { width: screen.w, height: screen.h });
      Object.assign(canvas.style, {
        width: `${screen.w * scale}px`,
        height: `${screen.h * scale}px`,
      });
    }
    const context = contextOf(canvas);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, screen.w, screen.h);
    return context;
  }

  /** Lays the dialog over the case, and over an open book that is wider; returns where it is. */
  private frame(layout: CaseLayout): Rect {
    const { open, scale, screen } = layout;
    const box = caseRect(layout);
    if (this.motion.opened >= 1) {
      const right = Math.min(screen.w, Math.max(box.x + box.w, open.x + open.w));
      box.x = Math.max(0, Math.min(box.x, open.x));
      box.w = right - box.x;
    }
    const px = (n: number) => `${n * scale}px`;
    Object.assign(this.dialog.style, {
      left: px(box.x),
      top: px(box.y),
      width: px(box.w),
      height: px(box.h),
    });
    return box;
  }

  /** Something drawn once and kept. */
  private keep(key: string, make: () => Art): Art {
    let art = this.made.get(key);
    if (!art) {
      if (this.made.size > 80) this.made.clear(); // a growing case is a new size in every frame
      art = make();
      this.made.set(key, art);
    }
    return art;
  }

  private spineOf(art: BookcaseArt, book: ShelfBook): Art {
    if (isOwned(book)) return art.spines[book.id];
    const id = book.id as BookId;
    const affordable = book.result === 'ok';
    return this.keep(`parcel ${id} ${affordable}`, () =>
      picture(SPINE_WIDTH[id], BOOK_HEIGHT, (context, fill) => {
        context.drawImage(parcelSide(art.parcel, SPINE_WIDTH[id]), 0, 0);
        drawPriceLabel(fill, SPINE_WIDTH[id], BOOKS[id].price, affordable);
      }),
    );
  }

  private coverOf(art: BookcaseArt, book: ShelfBook): Art {
    if (isOwned(book)) return art.covers[book.id];
    const id = book.id as BookId;
    return this.keep(`front ${id}`, () => parcelFront(art.parcel, this.label(id)));
  }

  private label(id: BookId): Art {
    return this.keep(`label ${id}`, () => labelArt(BOOKS[id].theme));
  }

  /** Where every book is now, those in the row before the one that is out. */
  private places(art: BookcaseArt, { shelf }: BookcaseStatus, layout: CaseLayout): Placed[] {
    const stand = footOnStand(layout.shelves.at(-1) ?? 0);
    return shelf
      .flatMap((book, i): Placed[] => {
        const place = layout.books[i];
        if (!place) return [];
        const { id } = book;
        const out = this.motion.outOf(id);
        const nudge = 4 * easeOut(clamp(out / 0.2));
        const across = easeInOut(clamp((out - 0.14) / 0.7));
        const turned = clamp((out - 0.3) / 0.7);
        const w = turnedWidth(place.w, this.coverOf(art, book).width, turned);
        const lift = Math.round(16 * Math.sin(Math.PI * clamp((out - 0.08) / 0.85)));
        return [
          {
            id,
            book,
            place,
            out,
            turned,
            w,
            x: Math.round(lerp(place.x + place.w / 2, layout.standX, across) - w / 2),
            foot: Math.round(lerp(footOnShelf(place.shelf) + nudge, stand, across)) - lift,
          },
        ];
      })
      .sort((a, b) => a.out - b.out);
  }

  /** The case on its way out of the HUD's shelf or back, its books with it. */
  private drawGrowing(
    context: CanvasRenderingContext2D,
    fill: Fill,
    art: BookcaseArt,
    { shelf, hud }: BookcaseStatus,
    layout: CaseLayout,
  ): void {
    const { scale, post } = layout;
    const e = easeOut(this.motion.grown);
    const between = (from: number, to: number) => Math.round(lerp(from, to, e));
    // The HUD's shelf, in this picture's pixels.
    const hudPixel = HUD_PIXEL / scale;
    const corner = {
      x: (window.innerWidth - RIGHT.w * HUD_PIXEL) / scale,
      y: (window.innerHeight - RIGHT.h * HUD_PIXEL) / scale,
    };
    const from = BUTTON_RECTS.cook;
    const x = between(corner.x + (from.x - 1) * hudPixel, layout.x);
    const y = between(corner.y + from.y * hudPixel, layout.y);
    const w = between(from.w * hudPixel, layout.w);
    const h = between((from.h - 7) * hudPixel, layout.h);
    const down = h / layout.h;
    const shape = { w, h, plinth: Math.round(layout.plinth * e * down), post };
    const whole = fullyDrawn(shape);
    if (whole) this.drawCasePicture(context, art, x, y, shape);
    else drawSmallCase(fill, x, y, shape);
    const inset = whole ? post : Math.min(4, Math.floor(w / 4));
    for (const at of layout.shelves) {
      const front = Math.round(y + (at - layout.y) * down);
      if (whole) this.drawShelf(context, art, x + inset, front, w - 2 * inset);
      else fill(x + inset, front, w - 2 * inset, 2, '#8a5a32');
    }
    const row = new Map(bookRow(hud).map((book) => [book.id, book]));
    shelf.forEach((book, i) => {
      const place = layout.books[i];
      if (!place) return;
      const start = row.get(book.id);
      if (!start && this.motion.grown < 0.55) return; // another parcel, not on the HUD
      const foot = footOnShelf(place.shelf);
      const size = start
        ? {
            x: between(corner.x + start.at * hudPixel, place.x),
            foot: between(corner.y + BOOKS_FLOOR * hudPixel, foot),
            w: between((start.pixels[0]?.length ?? 0) * hudPixel, place.w),
            h: between(start.pixels.length * hudPixel, BOOK_HEIGHT),
          }
        : {
            x: Math.round(x + (place.x - layout.x) * (w / layout.w)),
            foot: Math.round(y + (foot - layout.y) * down),
            w: Math.round((place.w * w) / layout.w),
            h: Math.round(BOOK_HEIGHT * down),
          };
      const [wide, tall] = [Math.max(3, size.w), Math.max(8, size.h)];
      const top = size.foot - tall + 1;
      fill(size.x - 1, top - 1, wide + 2, tall + 2, INK);
      if (isOwned(book)) {
        drawPlainSpine(fill, book.id, size.x, top, wide, tall);
        fill(size.x + Math.round(wide * 0.36), top + 5, 1, tall - 7, BOOK_COLORS[book.id].light);
      } else {
        const side = this.keep(`side ${wide} ${tall}`, () => parcelSide(art.parcel, wide, tall));
        context.drawImage(side, size.x, top);
      }
    });
  }

  private drawCasePicture(
    context: CanvasRenderingContext2D,
    art: BookcaseArt,
    x: number,
    y: number,
    shape: CaseShape,
  ): void {
    const drawn = this.keep(`case ${JSON.stringify(shape)}`, () =>
      casePicture(art.bookcase, shape),
    );
    context.drawImage(drawn, x - CASE_MARGIN.x, y - CASE_MARGIN.y);
  }

  private drawShelf(
    context: CanvasRenderingContext2D,
    art: BookcaseArt,
    x: number,
    front: number,
    w: number,
  ): void {
    const shelf = this.keep(`shelf ${w}`, () => shelfPicture(art.bookcase, w));
    context.drawImage(shelf, x, front - SHELF_DEPTH);
  }

  private drawCase(
    context: CanvasRenderingContext2D,
    fill: Fill,
    art: BookcaseArt,
    status: BookcaseStatus,
    layout: CaseLayout,
    placed: Placed[],
    nowMs: number,
    tags: Tags,
  ): void {
    const { motion } = this;
    const { x, y, w, post, shelves, standX } = layout;
    const standShelf = shelves.at(-1) ?? 0;
    this.drawCasePicture(context, art, x, y, layout);
    for (const front of shelves) this.drawShelf(context, art, x + post, front, w - 2 * post);
    drawStand(context, fill, art.stand, standX, standShelf, 'back');

    const hop = this.hop(status, nowMs);
    for (const book of placed) {
      const { id, place, out } = book;
      if (out > 0) drawGap(fill, place, BOOK_HEIGHT);
      if (motion.opened > 0 && id === motion.selected) continue; // it is in front of the case
      if (out < 0.2) drawFootShadow(fill, book.x, book.w, place.shelf);
      else if (out <= 0.85) {
        context.globalAlpha = SHADOW;
        fill(book.x + 5, book.foot - BOOK_HEIGHT + 7, book.w + 1, BOOK_HEIGHT - 3, INK);
        context.globalAlpha = 1;
      }
      if (this.isNew(book.book) && out <= 0) book.foot -= hop;
      this.drawBook(context, fill, art, book);
      const inRow = { x: book.x, y: book.foot - BOOK_HEIGHT + 1, w: book.w, h: BOOK_HEIGHT };
      if (out <= 0 && motion.choosing) {
        const { hovered, focused } = this.hits.touched;
        if (hovered === `take-${id}`) {
          fill(inRow.x - 1, inRow.y - 1, inRow.w + 2, 1, PAPER);
          fill(inRow.x - 1, inRow.y - 1, 1, inRow.h + 1, PAPER);
          fill(inRow.x + inRow.w, inRow.y - 1, 1, inRow.h + 1, PAPER);
        }
        if (focused === `take-${id}`) drawFocus(fill, inRow);
      }
    }
    drawStand(context, fill, art.stand, standX, standShelf, 'front');
    this.drawPaperComingOff(context, fill, art, layout, placed);
    for (const { book, out, x: left, w: width, foot } of placed)
      if (this.isNew(book) && out <= 0) drawSticker(fill, left + width / 2, foot - BOOK_HEIGHT - 5);
    for (const { x: at, shelf } of layout.bookends) drawBookend(fill, at, shelf);
    this.drawWords(fill, status, layout, tags);
    if (motion.choosing) this.drawChoices(status, layout, placed, tags);
  }

  /** A parcel the player has not had on the stand. */
  private isNew = (book: ShelfBook): boolean => !isOwned(book) && !this.tried.has(book.id);

  private drawBook(
    context: CanvasRenderingContext2D,
    fill: Fill,
    art: BookcaseArt,
    { id, book, x, foot, turned }: Placed,
  ): void {
    const looks = { spine: this.spineOf(art, book), cover: this.coverOf(art, book) };
    const { unwrapping } = this.motion;
    if (unwrapping?.id === id && unwrapping.t < UNWRAP_OPENS) {
      // Nothing peeks out from behind the paper.
      context.save();
      context.beginPath();
      context.rect(x + 1, foot - 111, 96, 112);
      context.clip();
      drawTurnedBook(context, fill, looks, x, foot, turned);
      context.restore();
      return;
    }
    const knock = !isOwned(book) && turned >= 1 ? this.knockOf(id) : null;
    if (knock !== null) drawKnock(context, art, this.label(id as BookId), x, foot - 112, knock);
    else drawTurnedBook(context, fill, looks, x, foot, turned);
  }

  private drawPaperComingOff(
    context: CanvasRenderingContext2D,
    fill: Fill,
    art: BookcaseArt,
    layout: CaseLayout,
    placed: Placed[],
  ): void {
    const { unwrapping } = this.motion;
    const book = placed.find(({ id }) => id === unwrapping?.id);
    if (!unwrapping || !book) return;
    const front = layout.shelves.at(-1) ?? 0;
    const top = layout.y + CROWN;
    const label = this.label(book.id as BookId);
    context.save();
    context.beginPath();
    context.rect(layout.x + layout.post, top, layout.w - 2 * layout.post, front - top);
    context.clip();
    drawUnwrapping(context, fill, art, label, book.x, book.foot - 112, unwrapping.t);
    context.restore();
    drawStand(context, fill, art.stand, layout.standX, front, 'front');
  }

  /** The title and numbers on the crown, and the chosen book's theme under the shelf. */
  private drawWords(fill: Fill, status: BookcaseStatus, layout: CaseLayout, tags: Tags): void {
    const { x, y, w, h, wide, tight, shelves, post } = layout;
    const middle = x + w / 2;
    const write = (text: string, at: number, line: number, color: string, bold = false) =>
      drawText(fill, text, Math.round(at - textWidth(text, bold) / 2), line, color, {
        bold,
        outline: INK,
      });
    const roomy = w > 240;
    write(titleText(status), roomy ? middle : middle - 4, y + 7, GOLD, roomy);
    const beside = tight
      ? `   ${COIN}${formatCoins(status.coins)}`
      : wide
        ? `   ${learnedIn(status.shelf)} learned`
        : '';
    drawText(fill, `Lv ${status.level}${beside}`, x + 12, y + 7, PAPER, { outline: INK });
    if (this.motion.opened <= 0)
      tags.text(
        { id: 'close', text: 'Close', name: 'Close', onPress: () => this.close() },
        x + w - 27,
        y + 4,
      );

    const chosen = status.shelf.find(({ id }) => id === this.motion.selected);
    if (!chosen || layout.plinth < ROOM_FOR_WORDS) return;
    const [theme, count] = aboutBook(chosen);
    if (tight) {
      const at = x + post + Math.round((w - 2 * post - 90) / 2);
      write(`${theme}  -  ${count}`, at, (shelves[0] ?? 0) + 10, PAPER);
    } else if (wide) write(`${theme}  -  ${count}`, middle, y + h - 16, PAPER);
    else if (layout.plinth >= 40) {
      write(theme, middle, y + h - 20, PAPER);
      write(count, middle, y + h - 9, PAPER);
    }
  }

  /** The arrows, the books in the row, and the tag under the one on the stand. */
  private drawChoices(
    { shelf }: BookcaseStatus,
    layout: CaseLayout,
    placed: Placed[],
    tags: Tags,
  ): void {
    const { x, w, wide, shelves, screen } = layout;
    const at = shelf.findIndex(({ id }) => id === this.motion.selected);
    if (shelf.length > 1) {
      const y = (shelves[0] ?? 0) - BOOK_HEIGHT / 2 - 18;
      const [size, out] = wide ? [20, 5] : [14, -2];
      const edge = size / 2 + 1;
      for (const [id, name, by, to, middle] of [
        ['prev', 'Previous book', -1, 'left', Math.max(edge, x - out)],
        ['next', 'Next book', 1, 'right', Math.min(screen.w - edge, x + w + out)],
      ] as const) {
        const other = shelf[at + by];
        const onPress = () => this.pick(other?.id);
        tags.arrow({ id, name, disabled: !other, onPress }, to, middle, y, size);
      }
    }
    for (const { id, book, place } of placed) {
      if (id === this.motion.selected) continue;
      const top = footOnShelf(place.shelf) - BOOK_HEIGHT;
      tags.press(
        {
          id: `take-${id}`,
          name: `Take out ${spokenName(book)}`,
          onPress: () => this.pick(id),
        },
        { x: place.x - 1, y: top, w: place.w + 2, h: BOOK_HEIGHT + 2 },
      );
    }
    const chosen = placed.find(({ id }) => id === this.motion.selected);
    if (!chosen || !this.motion.ready) return;
    const { book } = chosen;
    const middle = chosen.x + chosen.w / 2;
    const y = (shelves.at(-1) ?? 0) + 1;
    if (isOwned(book)) {
      const name = `Cook from ${spokenName(book)}`;
      const onPress = () => this.motion.openBook();
      tags.text({ id: 'open', text: 'Cook', bold: true, name, onPress }, middle, y);
      const cover = { x: chosen.x, y: chosen.foot - BOOK_HEIGHT, w: chosen.w, h: BOOK_HEIGHT };
      tags.press({ id: 'cover', name, onPress, extra: true }, cover);
      return;
    }
    const id = book.id as BookId;
    const { price } = BOOKS[id];
    const affordable = book.result === 'ok';
    tags.text(
      {
        id: 'buy',
        text: `Buy ${COIN}${price}`,
        bold: affordable,
        disabled: !affordable,
        name: `Buy the parcel, ${price} coins`,
        onPress: () => {
          this.buying = id;
          this.actions.onBuyBook(id);
        },
      },
      middle,
      y,
    );
  }

  /** The chosen book opening on the stand, growing to its full size, and then its pages. */
  private drawOpenBook(
    context: CanvasRenderingContext2D,
    fill: Fill,
    art: BookcaseArt,
    open: OpenBook,
    book: OpenBookStatus,
    layout: CaseLayout,
    placed: Placed[],
    nowMs: number,
    tags: Tags,
  ): void {
    const { opened, spread, turn } = this.motion;
    const from = placed.find(({ id }) => id === book.id);
    if (!from) return;
    const cover = this.coverOf(art, from.book);
    const page = cover.width - HINGE - 3;
    const spine = from.x + HINGE;
    const shut = {
      x: spine - page,
      y: from.foot - BOOK_HEIGHT + 3,
      w: 2 * page,
      h: BOOK_HEIGHT - 5,
    };
    if (opened < SWING) {
      const swung = opened / SWING;
      const facing = Math.cos(swung * Math.PI);
      open.drawCover(fill, book.id, shut, swung < 0.5 ? 0 : Math.round(-facing * page));
      if (swung >= 0.5) return;
      const front = cover.width - HINGE;
      const w = Math.max(1, Math.round(facing * front));
      const [y, h] = [shut.y - 4, shut.h + 8];
      fill(spine - 1, y, w + 2, h + 1, INK);
      context.drawImage(cover, HINGE, 0, front, cover.height, spine, y, w, h);
      context.drawImage(cover, 0, 0, HINGE, cover.height, spine - HINGE, y, HINGE, h);
      return;
    }
    const e = easeInOut((opened - SWING) / (1 - SWING));
    const between = (a: number, b: number) => Math.round(lerp(a, b, e));
    const to = layout.open;
    const rect = {
      x: between(shut.x, to.x),
      y: between(shut.y, to.y),
      w: 2 * between(shut.w / 2, to.w / 2),
      h: between(shut.h, to.h),
    };
    open.drawCover(fill, book.id, rect);
    if (opened < 1) {
      open.drawBlank(context, book, rect, layout);
      return;
    }
    if (turn) open.drawTurnUnder(context, book, turn, layout, rect);
    else
      open.draw(context, book, spread, layout, rect, tags, {
        hop: (dish) => (dish === this.hopping?.id ? this.dishHop(nowMs) : 0),
        onCook: (entry) => this.actions.onCookDish(entry),
      });
    this.drawPageTags(layout, rect, turn, spreadCount(book.rows.length), tags);
    if (turn) open.drawTurnOver(context, book, turn, layout, rect);
  }

  /** Back, Close and the page arrows, on the edges of the open book. */
  private drawPageTags(
    { wide, tight, screen }: CaseLayout,
    { x, y, w, h }: Rect,
    turn: BookcaseMotion['turn'],
    spreads: number,
    tags: Tags,
  ): void {
    tags.text(
      {
        id: 'back',
        text: '< Back',
        name: 'Back to the bookcase',
        onPress: () => this.motion.back(),
      },
      wide ? x + 22 : 26,
      y - 6,
    );
    tags.text(
      { id: 'close', text: 'Close', name: 'Close', onPress: () => this.close() },
      wide ? x + w - 22 : screen.w - 26,
      y - 6,
    );
    const at = turn && turn.t >= 0.5 ? turn.to : this.motion.spread;
    const size = wide && !tight ? 20 : 14;
    const sides = wide ? (tight ? [x + 1, x + w - 1] : [x - 7, x + w + 7]) : [7, screen.w - 7];
    for (const [id, name, by, to, middle = 0] of [
      ['page-prev', 'Previous page', -1, 'left', sides[0]],
      ['page-next', 'Next page', 1, 'right', sides[1]],
    ] as const) {
      const disabled = at + by < 0 || at + by >= spreads;
      const onPress = () => this.motion.turnPage(by, spreads, this.stillness.matches);
      tags.arrow({ id, name, disabled, onPress }, to, middle, y + (h >> 1) - 13, size);
    }
  }

  // --- Small movements ---

  private knockOf = (id: ShelfBook['id']): number | null =>
    this.stillness.matches || id !== this.motion.selected
      ? null
      : knockFrame(this.motion.onStandMs);

  private knock({ shelf }: BookcaseStatus): number | null {
    const chosen = shelf.find(({ id }) => id === this.motion.selected);
    return chosen && !isOwned(chosen) ? this.knockOf(chosen.id) : null;
  }

  /** How high the parcels not looked at yet are hopping. */
  private hop({ shelf }: BookcaseStatus, nowMs: number): number {
    if (this.stillness.matches || !this.motion.choosing || !shelf.some(this.isNew)) return 0;
    return Math.round(hopHeight(nowMs) / 1.4);
  }

  /** How far the dish whose Cook tag is pointed at is off its page. */
  private dishHop(nowMs: number): number {
    const { hovered, focused } = this.hits.touched;
    const tag = hovered ?? focused;
    const dish = this.openRows.find(({ id }) => cookId(id) === tag);
    if (!dish || this.stillness.matches) {
      this.hopping = null;
      return 0;
    }
    if (this.hopping?.id !== dish.id) this.hopping = { id: dish.id, sinceMs: nowMs };
    return dishHop(nowMs - this.hopping.sinceMs);
  }

  // --- Words ---

  private openStatus({ shelf, coins, dishes }: BookcaseStatus): OpenBookStatus | null {
    const book = shelf.find(({ id }) => id === this.motion.selected);
    if (!book || !isOwned(book) || (this.motion.opened <= 0 && this.motion.phase !== 'book')) {
      this.openRows = [];
      return null;
    }
    this.openRows = dishes(book.id);
    return {
      id: book.id,
      name: bookName(book.id),
      learned: progress(book, this.openRows.length),
      rows: this.openRows,
      coins,
    };
  }

  /** What a screen reader finds: the title, then the chosen book or the open pages. */
  private describe(status: BookcaseStatus, book: OpenBookStatus | null): void {
    const chosen = status.shelf.find(({ id }) => id === this.motion.selected);
    const parts = [titleText(status), `Level ${status.level}`];
    if (book && this.motion.phase === 'book')
      parts.push(book.name, book.learned, pageText(book, this.motion.spread));
    else {
      parts.push(`${learnedIn(status.shelf)} dishes learned`);
      if (chosen)
        parts.push(...(isOwned(chosen) ? [bookName(chosen.id)] : []), ...aboutBook(chosen));
    }
    const text = `${parts.join('. ')}.`;
    if (this.words.textContent !== text) this.words.textContent = text;
    const first = this.motion.spread * 4;
    const reading = this.motion.phase === 'book' && this.motion.opened >= 1 && !this.motion.turn;
    this.hits.describe(reading ? this.openRows.slice(first, first + 4) : []);
  }
}

const titleText = ({ station }: BookcaseStatus): string =>
  station ? `Cook on this ${SHOP[station].name.toLowerCase()}` : 'Choose a cookbook';

const bookName = (id: ShelfBook['id']): string =>
  id === SECRET_BOOK_ID ? SECRET_BOOK.name : BOOKS[id].name;

/** A parcel doesn't say which book it is. */
const spokenName = (book: ShelfBook): string => (isOwned(book) ? bookName(book.id) : 'the parcel');

const progress = ({ id, learned }: ShelfBook, dishes: number): string =>
  `${learned} of ${dishes} ${id === SECRET_BOOK_ID ? 'found' : 'learned'}`;

/** Dishes learned in all the cookbooks; the secret ones are found, not learned. */
const learnedIn = (shelf: readonly ShelfBook[]): number =>
  shelf.reduce((sum, { id, learned }) => sum + (id === SECRET_BOOK_ID ? 0 : learned), 0);

/** The two things said about the book on the stand. */
function aboutBook(book: ShelfBook): [string, string] {
  if (book.id === SECRET_BOOK_ID) return ['Secret dishes', progress(book, SECRET_DISH_IDS.length)];
  const { theme, recipes } = BOOKS[book.id];
  if (isOwned(book)) return [theme, progress(book, recipes.length)];
  return [
    'A new cookbook',
    book.result === 'ok' ? `${recipes.length} dishes` : 'Not enough coins yet',
  ];
}
