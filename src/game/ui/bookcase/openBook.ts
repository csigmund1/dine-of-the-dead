import type { ShelfBook } from '../../../sim/cookbook';
import type { PageNumber } from '../../artUrls';
import { formatCoins } from '../../format';
import { fillOn, mirrored, picture, pixelsOf, resized, silhouette, type Art } from '../canvasArt';
import { COIN, drawText, textWidth, wrapText } from '../shelf/font';
import { INK, PAPER, type Fill, type Rect } from '../shelf/pixels';
import type { CookbookEntry } from '../../../sim/cookbook';
import { PER_PAGE, PER_SPREAD, spreadCount, type DishRow } from './dishRows';
import type { CaseLayout } from './layout';
import { leafOf, leavesUnder, paperOf, spreadOf, type Side } from './leaves';
import { bentPage, LANDED, lifted } from './pageBend';
import { BOOK_COLORS } from './spineArt';
import { Tags } from './tags';

/** An open book: its cover's edge, its paper with the dishes printed on it, and turning a page. */

const TEXT = { ink: '#2a1f33', soft: '#3a3632', line: '#888373', warning: '#9e2834' };
const SHADE = '#2a1f33';

export interface OpenBookStatus {
  id: ShelfBook['id'];
  name: string;
  /** "3 of 11 learned". */
  learned: string;
  rows: DishRow[];
  coins: number;
}

/** A page on its way over; `t` goes from 0 to 1. */
export interface Turn {
  from: number;
  to: number;
  t: number;
}

export interface BookArt {
  pages: Readonly<Record<PageNumber | 'end', Art>>;
  /** A dish's picture, or null while it loads. */
  dish: (id: string) => Art | null;
}

/** What an open book does when it is touched; a page in the air does nothing. */
export interface PageTouch {
  /** How far a dish is off the page. */
  hop: (dish: string) => number;
  onCook: (entry: CookbookEntry) => void;
}
const UNTOUCHED: PageTouch = { hop: () => 0, onCook: () => {} };

interface Leaf {
  paper: Art;
  shade: Art;
  outline: Art;
}

/** Everything drawn once for a turn. */
interface TurnArt {
  key: string;
  left: Art;
  right: Art;
  front: Art;
  back: Art;
  landed: Art;
  leaves: { front: Leaf; back: Leaf };
}

const DISH = 48;
const HOP = { everyMs: 1500, ms: 360, height: 5 };

export class OpenBook {
  /** Leaves at the sizes last used; the book has another size in every frame while it opens. */
  private readonly leaves = new Map<string, Leaf>();
  private readonly dishes = new Map<string, Art>();
  private readonly under: Partial<Record<Side, { key: string; art: Art }>> = {};
  private turnArt: TurnArt | null = null;

  constructor(private readonly art: BookArt) {}

  /** A picture arrived: what was drawn without it is drawn again. */
  forget(): void {
    delete this.under.left;
    delete this.under.right;
    this.turnArt = null;
  }

  /** The book's cover, seen round its pages; `leftW` is how much of its left side has opened. */
  drawCover(fill: Fill, id: ShelfBook['id'], { x, y, w, h }: Rect, leftW = w / 2): void {
    const { light, base, shade } = BOOK_COLORS[id];
    const half = Math.round(w / 2);
    const left = x + half - leftW;
    const wide = leftW + half;
    fill(left - 4, y - 3, wide + 8, h + 7, INK);
    fill(left - 3, y - 4, wide + 6, h + 9, INK);
    fill(left - 3, y - 3, wide + 6, h + 7, base);
    fill(left - 3, y - 3, wide + 6, 1, light);
    fill(left - 3, y + h + 2, wide + 6, 2, shade);
    fill(x + w + 1, y - 2, 2, h + 5, shade);
    fill(left, y - 1, wide, h + 2, INK);
    fill(left, y, wide, h, '#d3c1ad');
    fill(x + half, y, 1, h, INK);
  }

  /** The pages of a spread. */
  draw(
    context: CanvasRenderingContext2D,
    book: OpenBookStatus,
    spread: number,
    layout: CaseLayout,
    rect: Rect,
    tags: Tags,
    touch: PageTouch,
  ): void {
    const [w, h] = [rect.w / 2, rect.h];
    for (const side of ['left', 'right'] as const) {
      const x = side === 'left' ? rect.x : rect.x + w;
      this.drawLeaves(context, book, spread, side, { x, y: rect.y, w, h }, layout);
      drawPage(
        context,
        this.dishArt,
        book,
        spread,
        side,
        { x, y: rect.y, w, h },
        layout,
        tags,
        touch,
      );
    }
    fillOn(context)(rect.x + w, rect.y, 1, h, INK);
  }

  /** Blank paper, for a book still opening. */
  drawBlank(
    context: CanvasRenderingContext2D,
    book: OpenBookStatus,
    rect: Rect,
    layout: CaseLayout,
  ): void {
    const [w, h] = [rect.w / 2, rect.h];
    this.drawLeaves(context, book, 0, 'left', { x: rect.x, y: rect.y, w, h }, layout, false);
    this.drawLeaves(context, book, 0, 'right', { x: rect.x + w, y: rect.y, w, h }, layout, false);
    fillOn(context)(rect.x + w, rect.y, 1, h, INK);
  }

  /** The pages lying still during a turn. The one that landed is among them at once. */
  drawTurnUnder(
    context: CanvasRenderingContext2D,
    book: OpenBookStatus,
    turn: Turn,
    layout: CaseLayout,
    rect: Rect,
  ): void {
    const art = this.artOf(book, turn, layout, rect);
    const w = rect.w / 2;
    context.drawImage(art.left, rect.x, rect.y);
    context.drawImage(art.right, rect.x + w, rect.y);
    if (turn.t >= LANDED)
      context.drawImage(art.landed, turn.to > turn.from ? rect.x : rect.x + w, rect.y);
    fillOn(context)(rect.x + w, rect.y, 1, rect.h, INK);
  }

  /** The page in the air, its shadow, and the dust it knocks up. Over everything else. */
  drawTurnOver(
    context: CanvasRenderingContext2D,
    book: OpenBookStatus,
    turn: Turn,
    layout: CaseLayout,
    rect: Rect,
  ): void {
    const { t } = turn;
    if (t <= 0) return;
    const fill = fillOn(context);
    const way = turn.to > turn.from ? 1 : -1;
    const w = rect.w / 2;
    const spine = rect.x + w;
    if (t < LANDED) {
      const art = this.artOf(book, turn, layout, rect);
      const edge = bentPage(t, w).at(-1)?.x ?? 0;
      const reach = Math.min(w, Math.round(Math.abs(edge) + 16 * lifted(t)));
      context.globalAlpha = 0.24;
      fill(edge * way >= 0 ? spine : spine - reach, rect.y, reach, rect.h, SHADE);
      context.globalAlpha = 1;
      drawBentPage(context, art, t, way, { x: spine, y: rect.y, w, h: rect.h });
      return;
    }
    const settled = (t - LANDED) / (1 - LANDED);
    for (let i = 0; i < 11; i++) {
      if (settled >= 0.35 + (i % 5) * 0.14) continue;
      const x = spine - way * (w - 4 + Math.round(settled * (5 + (i % 4) * 4)));
      const y = rect.y + rect.h * (0.06 + 0.088 * i);
      const drift = Math.round(((i % 3) - 1) * settled * 7 - settled * 4);
      const size = settled < 0.45 ? 2 : 1;
      fill(Math.round(x), Math.round(y) + drift, size, size, i % 2 ? '#d3c1ad' : '#b98550');
    }
  }

  private artOf(book: OpenBookStatus, turn: Turn, layout: CaseLayout, rect: Rect): TurnArt {
    const key = `${turn.from}>${turn.to} ${stampOf(book, layout)}`;
    if (this.turnArt?.key === key) return this.turnArt;
    const [w, h] = [rect.w / 2, rect.h];
    const [first, last] = [Math.min(turn.from, turn.to), Math.max(turn.from, turn.to)];
    const [here, there]: [Side, Side] = turn.to > turn.from ? ['right', 'left'] : ['left', 'right'];
    const print = (spread: number, side: Side, loose: boolean) =>
      picture(w, h, (context, fill) => {
        const at = { x: 0, y: 0, w, h };
        if (loose) context.drawImage(this.leaf(book, leafOf(spread, side), side, w, h).paper, 0, 0);
        else this.drawLeaves(context, book, spread, side, at, layout);
        drawPage(context, this.dishArt, book, spread, side, at, layout, new Tags(fill, null));
      });
    this.turnArt = {
      key,
      left: print(first, 'left', false),
      right: print(last, 'right', false),
      front: print(turn.from, here, true),
      back: print(turn.to, there, true),
      landed: print(turn.to, there, false),
      leaves: {
        front: this.leaf(book, last, here, w, h),
        back: this.leaf(book, last, there, w, h),
      },
    };
    return this.turnArt;
  }

  /**
   * A side's paper: under a torn leaf lies the next one, dishes and all, down to the cover. Every
   * leaf has one fixed place, so nothing moves when the one above it is turned.
   */
  private drawLeaves(
    context: CanvasRenderingContext2D,
    book: OpenBookStatus,
    spread: number,
    side: Side,
    { x, y, w, h }: Rect,
    layout: CaseLayout,
    printed = true,
  ): void {
    const key = JSON.stringify([spread, w, h, printed, printed ? stampOf(book, layout) : book.id]);
    let under = this.under[side];
    if (under?.key !== key) {
      const spreads = spreadCount(book.rows.length);
      const art = picture(w, h, (below, fill) => {
        const { shade } = BOOK_COLORS[book.id];
        fill(0, 0, w, h, shade);
        for (const leaf of leavesUnder(spread, side, spreads).reverse()) {
          drawLeaf(below, this.leaf(book, leaf, side, w, h));
          const its = spreadOf(leaf, side);
          if (printed && its >= 0 && its < spreads) {
            const at = { x: 0, y: 0, w, h };
            drawPage(below, this.dishArt, book, its, side, at, layout, new Tags(fill, null));
          }
        }
        drawLeaf(below, this.leaf(book, leafOf(spread, side), side, w, h));
      });
      under = { key, art };
      this.under[side] = under;
    }
    context.drawImage(under.art, x, y);
  }

  private leaf(book: OpenBookStatus, leaf: number, side: Side, w: number, h: number): Leaf {
    const number = paperOf(book.id, leaf, spreadCount(book.rows.length));
    const key = `${number} ${side} ${w} ${h}`;
    let found = this.leaves.get(key);
    if (!found) {
      if (this.leaves.size > 60) this.leaves.clear();
      const right = fittedPage(this.art.pages[number], w, h, number === 5 ? 86 : undefined);
      const paper = side === 'right' ? right : mirrored(right);
      found = { paper, shade: silhouette(paper, SHADE), outline: silhouette(paper, INK) };
      this.leaves.set(key, found);
    }
    return found;
  }

  /** A dish twice its size, or its shape in gray. */
  private readonly dishArt = (id: string, known: boolean): Art | null => {
    const key = `${id} ${known}`;
    const made = this.dishes.get(key);
    if (made) return made;
    const small = this.art.dish(id);
    if (!small) return null;
    const dish = known ? small : silhouette(small, '#a7a5a3');
    const art = picture(DISH, DISH, (context) => context.drawImage(dish, 4, 4, 40, 40));
    this.dishes.set(key, art);
    return art;
  };
}

/** Everything printed on a book's pages, so they are only drawn again when it changes. */
const stampOf = (book: OpenBookStatus, layout: CaseLayout): string =>
  JSON.stringify([book, layout.wide, layout.tight, layout.open]);

/** A leaf and the shadow it throws on the one below. */
function drawLeaf(context: CanvasRenderingContext2D, { paper, shade }: Leaf): void {
  context.globalAlpha = 0.38;
  context.drawImage(shade, 2, 2);
  context.drawImage(shade, 1, 1);
  context.globalAlpha = 1;
  context.drawImage(paper, 0, 0);
}

/**
 * A page's paper at another size: its corners as they are, more or less of its plain middle between
 * them. `cut` is the row its lower half starts at.
 */
function fittedPage(source: Art, w: number, h: number, cut = source.height >> 1): Art {
  const along = (length: number, own: number, middle: number) => (i: number) => {
    const start = length <= own ? Math.round((length * middle) / own) : middle;
    if (i < start) return i;
    if (length <= own || i >= length - (own - middle)) return own - (length - i);
    const band = 34;
    const k = (i - start) % (2 * band);
    return start - 1 - (k < band ? k : 2 * band - 1 - k);
  };
  return resized(
    source,
    w,
    h,
    along(w, source.width, source.width >> 1),
    along(h, source.height, cut),
  );
}

type DishArt = (id: string, known: boolean) => Art | null;

/** What is printed on one page: the book's name or progress, up to four dishes, the page number. */
function drawPage(
  context: CanvasRenderingContext2D,
  dishArt: DishArt,
  book: OpenBookStatus,
  spread: number,
  side: Side,
  { x, y, w, h }: Rect,
  { wide, tight }: CaseLayout,
  tags: Tags,
  touch = UNTOUCHED,
): void {
  if (!wide && side === 'left') return; // off the screen
  const fill = fillOn(context);
  const margin = 8;
  const left = x + (side === 'right' ? margin + 1 : margin - 1);
  const width = w - 2 * margin;
  const centred = (text: string, at: number, color: string) =>
    drawText(fill, text, left + (width >> 1) - (textWidth(text) >> 1), at, color);

  if (wide) centred(side === 'right' ? book.learned : book.name, y + 8, TEXT.soft);
  else if (textWidth(book.name) + textWidth(book.learned) + 4 > width)
    centred(book.name, y + 10, TEXT.soft);
  else {
    // Close to the paper's worn edge, so each letter keeps some clean paper round it.
    drawText(fill, book.name, left, y + 10, TEXT.soft, { outline: PAPER });
    const right = left + width - textWidth(book.learned);
    drawText(fill, book.learned, right, y + 10, TEXT.soft, { outline: PAPER });
  }
  fill(left, y + 19, width, 1, TEXT.line);
  if (side === 'right') centred(pageText(book, spread), y + h - 11, TEXT.soft);
  else if (tight) centred(`You have ${COIN}${formatCoins(book.coins)}`, y + h - 11, TEXT.soft);

  const count = wide ? PER_PAGE : PER_SPREAD;
  const first = spread * PER_SPREAD + (wide && side === 'right' ? PER_PAGE : 0);
  const height = Math.floor((h - 34) / count);
  book.rows.slice(first, first + count).forEach((row, i) => {
    const top = y + 22 + i * height;
    if (i > 0) for (let k = 0; k < width; k += 5) fill(left + k, top - 1, 3, 1, TEXT.line);
    const air = Math.max(1, Math.floor((height - (wide && h > 200 ? 58 : 54)) / 2));
    drawDish(context, fill, dishArt, row, left, top + air, width, tags, touch);
  });
}

export const pageText = (book: Pick<OpenBookStatus, 'rows'>, spread: number): string =>
  `Page ${spread + 1} of ${spreadCount(book.rows.length)}`;

/** The id of a dish's Cook tag. */
export const cookId = (dish: string): string => `cook-${dish}`;

function drawDish(
  context: CanvasRenderingContext2D,
  fill: Fill,
  dishArt: DishArt,
  row: DishRow,
  x: number,
  y: number,
  width: number,
  tags: Tags,
  { hop, onCook }: PageTouch,
): void {
  const lift = hop(row.id);
  if (row.picture === null) drawCloche(fill, x, y, row.known);
  else {
    const art = dishArt(row.picture, row.known);
    if (art) {
      if (row.known) drawDishShadow(fill, art, x - 1, y + 43, lift);
      context.drawImage(art, x - 1, y - lift);
    }
  }
  const left = x + 50;
  if (!row.known) {
    drawText(fill, row.name, left, y + 4, TEXT.soft, { bold: true });
    drawText(fill, row.note, left, y + 16, TEXT.warning);
    return;
  }
  const name = wrapText(row.name, width - 49, true);
  name.forEach((line, i) => drawText(fill, line, left, y + 9 * i, TEXT.ink, { bold: true }));
  const top = y + 9 * (name.length - 1);
  row.numbers.forEach((line, i) => drawText(fill, line, left, top + 11 + 10 * i, TEXT.ink));
  const noteAt = top + 11 + 10 * row.numbers.length;
  drawText(fill, row.note, left, noteAt, row.warns ? TEXT.warning : TEXT.soft);
  if (!row.cook) return;
  const { cost, entry } = row.cook;
  const text = `Cook ${COIN}${cost}`;
  tags.text(
    {
      id: cookId(row.id),
      text,
      bold: true,
      disabled: row.warns,
      name: `Cook ${row.name}, ${cost} coins${row.warns ? `, ${row.note}` : ''}`,
      onPress: () => onCook(entry),
      row: row.id,
    },
    left + (textWidth(text, true) + 8) / 2 + 1,
    top + 41,
    2,
  );
}

/** How far a dish is off the page, a while after its Cook tag was first pointed at. */
export function dishHop(ms: number): number {
  const t = ms % HOP.everyMs;
  return t < HOP.ms ? Math.round(HOP.height * Math.sin((t / HOP.ms) * Math.PI)) : 0;
}

const widths = new WeakMap<Art, { left: number; right: number }>();

/** The shadow is centred under the whole dish, and shrinks as it hops. */
function drawDishShadow(fill: Fill, dish: Art, x: number, y: number, lift: number): void {
  let span = widths.get(dish);
  if (!span) {
    const columns = pixelsOf(dish).flatMap((row) => row.flatMap((c, i) => (c ? [i] : [])));
    span = { left: Math.min(...columns), right: Math.max(...columns) + 1 };
    widths.set(dish, span);
  }
  const middle = x + (span.left + span.right) / 2;
  const reach = (span.right - span.left) / 2 + 2 - Math.round(lift / 2);
  drawOval(fill, middle, y, reach, 3, '#d3c1ad');
  drawOval(fill, middle, y, reach - 3, 2, '#957e54');
}

function drawOval(fill: Fill, x: number, y: number, rx: number, ry: number, color: string): void {
  for (let j = -ry; j <= ry; j++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2)));
    fill(x - half, y + j, 2 * half, 1, color);
  }
}

/** A secret dish has no picture yet: it is under a silver cover. */
function drawCloche(fill: Fill, x: number, y: number, found: boolean): void {
  const metal = found ? '#8b9ab1' : '#a7a5a3';
  fill(x + 10, y + 36, 26, 3, found ? '#6c7992' : metal);
  for (const [half, down] of [
    [4, 0],
    [7, 2],
    [9, 5],
    [11, 9],
    [12, 14],
  ] as const)
    fill(x + 23 - half, y + 18 + down, 2 * half, 18 - down, metal);
  fill(x + 21, y + 15, 4, 3, metal);
  if (!found) drawText(fill, '?', x + 21, y + 25, PAPER);
}

/** The page in the air: each column of it where the bend puts it, the nearest to the player last. */
function drawBentPage(
  context: CanvasRenderingContext2D,
  { front, back, leaves }: TurnArt,
  t: number,
  way: 1 | -1,
  { x: spine, y, w, h }: Rect,
): void {
  const bend = bentPage(t, w);
  const high = lifted(t);
  const columns = [];
  for (let i = 0; i < w; i++) {
    const [from, to] = [bend[i], bend[i + 1]];
    if (!from || !to) continue;
    const tall = Math.round(h * (1 + (0.17 * from.z) / w));
    const ends = [spine + way * from.x, spine + way * to.x];
    const left = Math.floor(Math.min(...ends));
    const facing = Math.cos(to.lean) >= 0;
    columns.push({
      z: (from.z + to.z) / 2,
      x: left,
      y: Math.round(y + (h - tall) / 2) + Math.round(-10 * high * (i / w) ** 2),
      w: Math.max(1, Math.ceil(Math.max(...ends)) - left),
      h: tall,
      facing,
      lean: Math.sin(to.lean),
      /** The column of the page's picture. */
      source: facing === way > 0 ? i : w - 1 - i,
    });
  }
  columns.sort((a, b) => a.z - b.z);
  for (const c of columns) {
    const { outline } = c.facing ? leaves.front : leaves.back;
    context.drawImage(outline, c.source, 0, 1, h, c.x - 1, c.y - 1, c.w + 2, c.h + 2);
  }
  for (const c of columns) {
    const place = [c.source, 0, 1, h, c.x, c.y, c.w, c.h] as const;
    context.drawImage(c.facing ? front : back, ...place);
    const dark = (Math.round(c.lean * (c.facing ? 5 : 3.2)) / 5) * 0.34;
    if (dark <= 0.03) continue;
    context.globalAlpha = dark;
    context.drawImage((c.facing ? leaves.front : leaves.back).shade, ...place);
    context.globalAlpha = 1;
  }
}
