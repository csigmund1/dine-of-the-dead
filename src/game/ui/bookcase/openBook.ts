import type { ShelfBook } from '../../../sim/cookbook';
import type { PageNumber } from '../../artUrls';
import { fillOn, mirrored, picture, resized, silhouette, type Art } from '../canvasArt';
import { INK, type Fill, type Rect } from '../shelf/pixels';
import { spreadCount } from './dishRows';
import { drawPage, type OpenBookStatus, type PageTouch } from './printedPage';
import type { CaseLayout } from './layout';
import { leafOf, leavesUnder, paperOf, spreadOf, type Side } from './leaves';
import { bentPage, LANDED, lifted } from './pageBend';
import { BOOK_COLORS } from './spineArt';
import { Tags } from '../tags';

/** An open book: its cover's edge, its paper with the dishes printed on it, and turning a page. */

const SHADE = '#2a1f33';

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
