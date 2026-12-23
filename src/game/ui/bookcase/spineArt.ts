import type { BookId } from '../../../sim/books';
import type { ShelfBook } from '../../../sim/cookbook';
import { SECRET_BOOK_ID } from '../../../sim/secretDishes';
import { picture, pixelsOf, type Art } from '../canvasArt';
import { COIN, drawText, textDots, textWidth } from '../shelf/font';
import { drawPixels, GOLD, INK, PAPER, type Fill, type Pixels } from '../shelf/pixels';
import { EMBLEMS } from './emblems';
import { BOOK_HEIGHT } from './layout';

/**
 * The books' spines. A cookbook's is unrolled from the strip down the left of its own cover, so it
 * is the same leather and stitching; its emblem and title are drawn on.
 */

export interface BookColors {
  light: string;
  base: string;
  shade: string;
  dark: string;
}

const colors = (light: string, base: string, shade: string, dark: string): BookColors => ({
  light,
  base,
  shade,
  dark,
});

/** Each book's leather, taken from its cover. */
export const BOOK_COLORS: Readonly<Record<ShelfBook['id'], BookColors>> = {
  graveyardGrill: colors('#4e8c89', '#265c5d', '#1b4a4d', '#0d3035'),
  deadOfMorning: colors('#da9443', '#945124', '#7b3f20', '#462a1f'),
  sweetRotSweets: colors('#f397b4', '#b03e6b', '#a9426c', '#531531'),
  butchersCrypt: colors('#862b35', '#4b0d1c', '#2e0d1c', '#220915'),
  witchsCauldron: colors('#6b4473', '#47304f', '#2a1b36', '#150e1e'),
  gutNoodleHouse: colors('#47537c', '#2d3a5c', '#1d2440', '#181d39'),
  necronomicuisine: colors('#667077', '#3a3632', '#1d1b1f', '#0e0b14'),
};

/** How thick each book is. */
export const SPINE_WIDTH: Readonly<Record<ShelfBook['id'], number>> = {
  graveyardGrill: 28,
  deadOfMorning: 22,
  sweetRotSweets: 20,
  butchersCrypt: 34,
  witchsCauldron: 27,
  gutNoodleHouse: 23,
  necronomicuisine: 37,
};

/** How a cover's strip becomes a spine. Columns are the cover's, from its left edge. */
interface Unrolled {
  /** Columns at the rounded edge, kept as they are. */
  rim: number;
  /** The column its highlight is in, or none. */
  lit: number | null;
  /** Two columns of plain leather; every fourth column of the spine uses the second. */
  plain: readonly [number, number];
  /** The sewn hinge: first column, and the one after its last. */
  seam: readonly [number, number];
  /** Rows moved out of the title's way: the block from `from` to `to` changes places with the one `by` further down. */
  swap?: { from: number; to: number; by: number };
  /** Rows where even the plain leather has something on it, to keep whole. */
  patches?: readonly (readonly [number, number])[];
  /** Its plain leather, when the book's base colour is too dark for it. */
  leather?: string;
}

const UNROLLED: Readonly<Record<BookId, Unrolled>> = {
  graveyardGrill: { rim: 3, lit: 6, plain: [5, 7], seam: [9, 14] },
  deadOfMorning: { rim: 3, lit: 6, plain: [5, 7], seam: [8, 12] },
  sweetRotSweets: {
    rim: 2,
    lit: 7,
    plain: [4, 8],
    seam: [10, 13],
    swap: { from: 84, to: 97, by: 13 },
    patches: [
      [17, 38],
      [84, 93],
    ],
  },
  butchersCrypt: { rim: 3, lit: 5, plain: [4, 6], seam: [7, 13], leather: '#560f1f' },
  witchsCauldron: { rim: 4, lit: null, plain: [5, 6], seam: [7, 11] },
  gutNoodleHouse: {
    rim: 2,
    lit: 7,
    plain: [3, 4],
    seam: [8, 12],
    swap: { from: 86, to: 96, by: 12 },
    patches: [
      [13, 36],
      [86, 95],
    ],
  },
};

interface Title {
  lines: readonly [string, string];
  /** The middle of the title, down the spine. */
  y: number;
  ink: readonly [string, string];
  edge: string | null;
  /** The edge is a shadow to the lower right rather than a line all round. */
  shadow?: boolean;
}
const TITLES: Readonly<Record<ShelfBook['id'], Title>> = {
  graveyardGrill: title(['GRAVEYARD', 'GRILL'], 66, '#a3b044', INK),
  deadOfMorning: { ...title(['DEAD OF', 'MORNING'], 68, '#2c0409', '#b8702f'), shadow: true },
  sweetRotSweets: title(['SWEET ROT', 'SWEETS'], 67, '#531531', null),
  butchersCrypt: title(["BUTCHER'S", 'CRYPT'], 66, '#f1dc94', '#220915'),
  witchsCauldron: title(["WITCH'S", 'CAULDRON'], 66, '#8fd45a', '#1c1026', '#dc7f35'),
  gutNoodleHouse: title(['GUT NOODLE', 'HOUSE'], 68, '#fbe09b', '#141a33'),
  necronomicuisine: title(['NECRO', 'NOMICUISINE'], 61, '#9a6a9e', null),
};
function title(
  lines: [string, string],
  y: number,
  ink: string,
  edge: string | null,
  second = ink,
): Title {
  return { lines, y, ink: [ink, second], edge };
}

/** A cookbook's spine, from its trimmed cover. */
export function spineArt(id: BookId, cover: Art): Art {
  const w = SPINE_WIDTH[id];
  const h = BOOK_HEIGHT;
  const source = pixelsOf(cover, { x: 0, y: 0, w: 20, h: cover.height });
  const color = leatherOf(id, source);
  return picture(w, h, (_, fill) => {
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) fill(x, y, 1, 1, color(x, y));
    fill(0, 2, 1, h - 4, BOOK_COLORS[id].dark); // the far side of the round back
    for (const y of [0, h - 1]) {
      fill(0, y, 2, 1, INK);
      fill(w - 1, y, 1, 1, INK);
    }
    fill(0, 1, 1, 1, INK);
    TRIM[id](fill, w, h);
    drawTitle(fill, id, titleCentre(id, w));
  });
}

/** The colour of each pixel of a spine's leather, before anything is drawn on it. */
function leatherOf(id: BookId, source: Pixels): (x: number, y: number) => string {
  const w = SPINE_WIDTH[id];
  const { rim, lit, plain, seam, swap, patches = [], leather } = UNROLLED[id];
  const book = BOOK_COLORS[id];
  const base = leather ?? book.base;
  const seamWidth = seam[1] - seam[0];
  const middle = w - rim - seamWidth;
  const highlight = rim + Math.round(middle * 0.3);
  const last = source.length - 1;
  const at = (x: number, y: number) => source[Math.min(last, Math.max(0, y))]?.[x] ?? book.base;
  const row = (y: number): number => {
    if (!swap) return y;
    const { from, to, by } = swap;
    if (y >= from && y < to) return y + by;
    return y >= from + by && y < to + by ? y - by : y;
  };
  return (x, y) => {
    const r = row(y);
    if (x < rim) return at(x + 1, r);
    if (x >= w - seamWidth) return at(seam[0] + x - (w - seamWidth), r);
    if (lit !== null && (x === highlight || (x === highlight + 1 && w > 26))) return at(lit, r);
    const onPatch = patches.some(([from, to]) => r >= from && r <= to);
    if (onPatch || y < 3 || y > BOOK_HEIGHT - 4) return at(plain[x % 4 === 3 ? 1 : 0], r);
    // Calm leather: darker toward both sides, with a few scuffs.
    const across = (x - rim) / middle;
    const scuff = (x * 374761 + y * 668265 + x * y * 97) % 997;
    if (across > 0.86 && (y + x) % 3 === 0) return base;
    if (scuff < 16) return book.shade;
    if (scuff > 988) return book.light;
    return across < 0.1 || across > 0.86 ? book.shade : base;
  };
}

const plaque = (id: ShelfBook['id']): boolean => id === 'graveyardGrill';
/** The middle column of a spine's emblem and title. */
function titleCentre(id: ShelfBook['id'], w: number): number {
  if (plaque(id)) return (w - 3) / 2;
  if (id === 'sweetRotSweets') return (w - 2) / 2;
  return id === SECRET_BOOK_ID ? w / 2 - 1 : (w - 4) / 2 + 0.5;
}

function drawEmblem(fill: Fill, emblem: Pixels, x: number, y: number): void {
  const w = emblem[0]?.length ?? 0;
  drawPixels(fill, emblem, Math.round(x - w / 2), Math.round(y - emblem.length / 2));
}

/** The title, in two lines running down the spine. */
function drawTitle(fill: Fill, id: ShelfBook['id'], x: number): void {
  const { lines, y, ink, edge, shadow } = TITLES[id];
  const right = Math.round(x + (lines.length * 8 - 1) / 2);
  const dots = lines.flatMap((line, n) => {
    const top = Math.round(y - textWidth(line) / 2);
    const color = ink[n] ?? ink[0];
    return textDots(line).map((dot) => ({ x: right - n * 8 - 1 - dot.y, y: top + dot.x, color }));
  });
  if (edge)
    for (const dot of dots) {
      if (shadow) fill(dot.x + 1, dot.y + 1, 1, 1, edge);
      else {
        fill(dot.x - 1, dot.y, 3, 1, edge);
        fill(dot.x, dot.y - 1, 1, 3, edge);
      }
    }
  for (const dot of dots) fill(dot.x, dot.y, 1, 1, dot.color);
}

/** Drops of slime running down from the top: column and length of each. */
const drip = (fill: Fill, drops: readonly (readonly [number, number])[], color: string): void =>
  drops.forEach(([x, length]) => fill(x, 0, 1, length, color));

/** What is on each cover, on its spine too. */
const TRIM: Readonly<Record<BookId, (fill: Fill, w: number, h: number) => void>> = {
  graveyardGrill(fill, w) {
    // The plank from its cover, nailed on.
    const n = w - 7;
    fill(1, 38, n + 2, 58, INK);
    fill(2, 39, n, 56, '#b59b76');
    fill(2, 39, n, 1, '#c9b18b');
    fill(2, 94, n, 1, '#8a6f4c');
    fill(2, 39, 1, 56, '#c9b18b');
    fill(n + 1, 40, 1, 55, '#96794f');
    fill(5, 41, 1, 9, '#96794f');
    fill(n - 2, 78, 1, 14, '#96794f');
    fill(10, 88, 1, 6, '#96794f');
    for (const x of [3, n]) for (const y of [40, 93]) fill(x, y, 1, 1, '#5a4a36');
    fill(n - 1, 39, 3, 1, INK);
    fill(2, 95, 2, 1, INK);
    drawEmblem(fill, EMBLEMS.graveyardGrill, titleCentre('graveyardGrill', w), 25);
  },
  deadOfMorning(fill, w) {
    drawEmblem(fill, EMBLEMS.deadOfMorning, titleCentre('deadOfMorning', w), 25);
  },
  sweetRotSweets(fill, w) {
    // The leather patch with its tan stitching, and the pale panel its title is printed on.
    fill(0, 16, w - 2, 23, '#2c0b1e');
    fill(0, 17, w - 3, 21, '#b38065');
    fill(0, 18, w - 4, 19, '#531531');
    fill(0, 18, w - 4, 1, '#6b2244');
    fill(w - 5, 19, 1, 18, '#3a0d22');
    fill(1, 41, w - 4, 54, '#531531');
    fill(2, 42, w - 6, 52, '#eb9cb4');
    fill(2, 42, w - 6, 1, '#dc6e95');
    fill(2, 42, 1, 52, '#dc6e95');
    drawEmblem(fill, EMBLEMS.sweetRotSweets, titleCentre('sweetRotSweets', w) - 0.5, 28);
  },
  butchersCrypt(fill, w, h) {
    // Iron on the corners.
    for (const y of [3, h - 13]) {
      fill(1, y, 6, 10, INK);
      fill(1, y + 1, 5, 8, '#5b5347');
      fill(1, y + 1, 5, 1, '#8d8068');
      fill(2, y + 3, 2, 2, '#a59777');
      fill(4, y + 7, 1, 1, '#2e2a25');
    }
    drawEmblem(fill, EMBLEMS.butchersCrypt, titleCentre('butchersCrypt', w), 25);
  },
  witchsCauldron(fill, w) {
    // Thorns through the leather, slime over the top.
    for (const y of [12, 52, 91]) {
      fill(0, y + 1, 3, 2, INK);
      fill(0, y + 1, 2, 1, '#a18d70');
      fill(w - 4, y, 3, 3, INK);
      fill(w - 3, y + 1, 2, 1, '#a18d70');
    }
    const drops = [
      [4, 3],
      [5, 10],
      [6, 14],
      [7, 5],
      [8, 3],
      [9, 3],
      [10, 6],
      [11, 3],
      [14, 3],
      [15, 8],
      [16, 4],
    ] as const;
    drip(fill, drops, '#6f5a80');
    fill(4, 0, 13, 1, '#94809f');
    fill(5, 5, 1, 4, '#94809f');
    fill(6, 14, 1, 2, '#8f7a9c');
    drawEmblem(fill, EMBLEMS.witchsCauldron, titleCentre('witchsCauldron', w), 26);
  },
  gutNoodleHouse(fill, w) {
    const drops = [
      [3, 5],
      [4, 10],
      [5, 16],
      [6, 9],
      [7, 4],
      [8, 4],
      [9, 7],
      [10, 3],
    ] as const;
    drip(fill, drops, '#7fbf55');
    fill(3, 0, 8, 1, '#a5de6d');
    fill(4, 4, 1, 4, '#a5de6d');
    fill(5, 15, 1, 2, '#4f8a43');
    drawEmblem(fill, EMBLEMS.gutNoodleHouse, titleCentre('gutNoodleHouse', w), 27);
  },
};

/** A book's boards and pages at any size, in its colours: a spine without anything on it. */
export function drawPlainSpine(
  fill: Fill,
  id: ShelfBook['id'],
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const { light, base, shade, dark } = BOOK_COLORS[id];
  const side = w > 14 ? 3 : 1;
  fill(x, y + 1, w, 3, shade);
  fill(x + 1, y + 1, w - 2, 1, '#888373');
  fill(x + 1, y + 2, w - 2, 1, '#d3c1ad');
  fill(x + 1, y + 3, w - 2, 1, '#a7a5a3');
  fill(x, y + 4, w, h - 4, base);
  fill(x + w - 1 - side, y + 5, side, h - 5, shade);
  fill(x + w - 1, y + 5, 1, h - 5, dark);
  fill(x, y + 5, 1, h - 6, light);
  fill(x, y + 4, w, 1, light);
  fill(x, y + h - 1, w, 1, dark);
}

/** The Necronomicuisine's spine: iron straps, and an eye that watches. */
export function secretSpineArt(): Art {
  const id = SECRET_BOOK_ID;
  const w = SPINE_WIDTH[id];
  const { light, base, shade, dark } = BOOK_COLORS[id];
  return picture(w, BOOK_HEIGHT, (_, fill) => {
    drawPlainSpine(fill, id, 0, 0, w, BOOK_HEIGHT);
    for (const y of [8, 28, 91]) {
      fill(0, y, w, 1, light);
      fill(0, y + 1, w, 2, base);
      fill(w - 4, y + 1, 3, 2, shade);
      fill(w - 1, y, 1, 3, dark);
      fill(0, y + 3, w, 1, dark);
    }
    for (const y of [27, 91]) drawStrap(fill, 0, y, w, 5, [3, w - 5], 1);
    fill(4, 100, 2, 3, light);
    fill(8, 103, 3, 1, shade);
    const middle = titleCentre(id, w);
    drawEmblem(fill, EMBLEMS.eye, middle, 18);
    drawTitle(fill, id, middle);
  });
}

function drawStrap(
  fill: Fill,
  x: number,
  y: number,
  w: number,
  h: number,
  rivets: readonly number[],
  rivet: number,
): void {
  fill(x, y, w, h, INK);
  fill(x, y + 1, w, h - 2, '#4c545d');
  fill(x, y + 1, w, 1, '#8b9ab1');
  for (const at of rivets) fill(at, y + Math.floor(h / 2), rivet, rivet, INK);
}

/** Half-widths and rows of the eye on the secret cover, from its middle out. */
const EYE = [
  [8, 6],
  [14, 5],
  [19, 4],
  [23, 3],
  [26, 2],
  [28, 1],
  [29, 0],
] as const;

/** A stand-in for the Necronomicuisine's cover, which has no art yet. */
export function secretCoverArt(): Art {
  const { light, base, shade } = BOOK_COLORS[SECRET_BOOK_ID];
  const [w, h] = [97, BOOK_HEIGHT];
  return picture(w, h, (_, fill) => {
    fill(1, 0, w - 2, h, INK);
    fill(0, 1, w, h - 2, INK);
    fill(1, 1, 12, h - 2, shade);
    fill(1, 1, 1, h - 2, light);
    fill(13, 1, w - 14, h - 6, base);
    fill(13, 1, w - 14, 1, light);
    fill(12, 1, 1, h - 2, INK);
    fill(w - 3, 2, 2, h - 8, shade);
    fill(13, h - 5, w - 15, 3, '#888373');
    fill(13, h - 4, w - 15, 1, '#d3c1ad');
    fill(13, h - 6, w - 14, 1, INK);
    for (const y of [24, 84]) drawStrap(fill, 1, y, w - 2, 7, [6, 20, 50, 80], 2);
    const [x, y] = [55, 58];
    for (const [r, k] of EYE) fill(x - r - 1, y - k * 2 - 2, 2 * r + 2, 4 * k + 4, INK);
    for (const [r, k] of EYE) fill(x - r, y - k * 2 - 1, 2 * r, 4 * k + 2, PAPER);
    fill(x - 8, y - 10, 16, 20, '#5a7f3a');
    fill(x - 10, y - 7, 20, 14, '#5a7f3a');
    fill(x - 8, y - 8, 14, 15, '#8aaa4a');
    fill(x - 3, y - 8, 5, 16, INK);
    fill(x - 6, y - 6, 3, 3, PAPER);
    for (const [text, at] of [
      ['NECRO', 12],
      ['NOMICUISINE', 97],
    ] as const)
      drawText(fill, text, x - Math.round(textWidth(text, true) / 2), at, '#9a6a9e', {
        bold: true,
      });
  });
}

/** A paper label round the foot of a spine, with what the book costs. */
export function drawPriceLabel(fill: Fill, w: number, price: number, affordable: boolean): void {
  const [y, h] = [93, 17];
  fill(0, y, w, h, INK);
  fill(0, y + 1, w, h - 2, PAPER);
  fill(0, y + h - 2, w, 1, '#d3c1ad');
  fill(w - 3, y + 1, 3, h - 2, '#d3c1ad');
  fill(w - 1, y + 1, 1, h - 2, '#a7a5a3');
  const middle = (w - 1) / 2;
  drawText(fill, COIN, Math.round(middle - 3.5), y + 1, GOLD);
  const text = String(price);
  const ink = affordable ? '#2a1f33' : '#9e2834';
  drawText(fill, text, Math.round(middle - textWidth(text) / 2), y + 8, ink);
}
