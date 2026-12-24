import type { CookbookEntry, ShelfBook } from '../../../sim/cookbook';
import { formatCoins } from '../../format';
import { fillOn, pixelsOf, type Art } from '../canvasArt';
import { COIN, drawText, textWidth, wrapText } from '../shelf/font';
import { PAPER, type Fill, type Rect } from '../shelf/pixels';
import { PER_PAGE, PER_SPREAD, spreadCount, type DishRow } from './dishRows';
import type { CaseLayout } from './layout';
import type { Side } from './leaves';
import type { Tags } from '../tags';

/** What is printed on the pages of an open book: its dishes, and a Cook tag for each. */

const TEXT = { ink: '#2a1f33', soft: '#3a3632', line: '#888373', warning: '#9e2834' };
const HOP = { everyMs: 1500, ms: 360, height: 5 };

export interface OpenBookStatus {
  id: ShelfBook['id'];
  name: string;
  /** "3 of 11 learned". */
  learned: string;
  rows: DishRow[];
  coins: number;
}

/** What an open book does when it is touched; a page in the air does nothing. */
export interface PageTouch {
  /** How far a dish is off the page. */
  hop: (dish: string) => number;
  onCook: (entry: CookbookEntry) => void;
}
const UNTOUCHED: PageTouch = { hop: () => 0, onCook: () => {} };

/** A dish's picture, or its shape while it is not known; null while it loads. */
export type DishArt = (id: string, known: boolean) => Art | null;

/** What is printed on one page: the book's name or progress, up to four dishes, the page number. */
export function drawPage(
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
