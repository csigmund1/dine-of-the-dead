import type { CookbookEntry, ShelfBook } from '../../../sim/cookbook';
import { MOST_HATS } from '../../../sim/hats';
import { formatCoins } from '../../format';
import { fillOn, type Art } from '../canvasArt';
import { drawCloche, drawDishShadow } from '../dishPicture';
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
    const lines = row.numbers.flatMap((text) => wrapText(text, width - 49));
    lines.forEach((line, i) => drawText(fill, line, left, y + 16 + 10 * i, TEXT.ink));
    drawText(fill, row.note, left, y + 16 + 10 * lines.length, TEXT.warning);
    return;
  }
  if (row.hats) drawHats(fill, row.hats.hats, x + 7, y + 46);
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

/** A dish's chef hats side by side, those not earned yet only as a shape. A placeholder for real art. */
function drawHats(fill: Fill, hats: number, x: number, y: number): void {
  for (let i = 0; i < MOST_HATS; i++) {
    const cloth = i === MOST_HATS - 1 ? '#f0cf4e' : '#f3f6ef';
    const [line, inside] = i < hats ? [TEXT.ink, cloth] : [TEXT.line, PAPER];
    const at = x + 12 * i;
    fill(at + 2, y, 6, 1, line);
    fill(at + 1, y + 1, 8, 3, line);
    fill(at + 2, y + 4, 6, 4, line);
    fill(at + 2, y + 1, 6, 2, inside);
    fill(at + 3, y + 3, 4, 2, inside);
    fill(at + 3, y + 6, 4, 1, inside);
  }
}

/** How far a dish is off the page, a while after its Cook tag was first pointed at. */
export function dishHop(ms: number): number {
  const t = ms % HOP.everyMs;
  return t < HOP.ms ? Math.round(HOP.height * Math.sin((t / HOP.ms) * Math.PI)) : 0;
}
