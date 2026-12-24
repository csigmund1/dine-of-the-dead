import type { Fill } from './pixels';

/**
 * The game's hand-drawn pixel font, for the shelves, the cookbook and the brain: 7 rows for a capital or
 * digit, 9 with a tail. Each glyph is its rows from the top ('0' for an empty one). An accented
 * letter is written without its accent.
 */
const GLYPH_ROWS = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '1111 1000 1000 1110 1000 1000 1111',
  F: '1111 1000 1000 1110 1000 1000 1000',
  G: '01110 10001 10000 10111 10001 10001 01110',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '111 010 010 010 010 010 111',
  J: '0011 0001 0001 0001 0001 1001 0110',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '1000 1000 1000 1000 1000 1000 1111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10101 10011 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  a: '0 0 0110 0001 0111 1001 0111',
  b: '1000 1000 1110 1001 1001 1001 1110',
  c: '0 0 011 100 100 100 011',
  d: '0001 0001 0111 1001 1001 1001 0111',
  e: '0 0 0110 1001 1111 1000 0111',
  f: '011 100 111 100 100 100 100',
  g: '0 0 0111 1001 1001 1001 0111 0001 0110',
  h: '1000 1000 1110 1001 1001 1001 1001',
  i: '1 0 1 1 1 1 1',
  j: '01 00 01 01 01 01 01 01 10',
  k: '1000 1000 1001 1010 1100 1010 1001',
  l: '1 1 1 1 1 1 1',
  m: '0 0 11110 10101 10101 10101 10101',
  n: '0 0 1110 1001 1001 1001 1001',
  o: '0 0 0110 1001 1001 1001 0110',
  p: '0 0 1110 1001 1001 1001 1110 1000 1000',
  q: '0 0 0111 1001 1001 1001 0111 0001 0001',
  r: '0 0 101 110 100 100 100',
  s: '0 0 0111 1000 0110 0001 1110',
  t: '010 010 111 010 010 010 011',
  u: '0 0 1001 1001 1001 1001 0111',
  v: '0 0 101 101 101 101 010',
  w: '0 0 10101 10101 10101 10101 01010',
  x: '0 0 101 101 010 101 101',
  y: '0 0 1001 1001 1001 1001 0111 0001 0110',
  z: '0 0 1111 0010 0100 1000 1111',
  0: '0110 1001 1001 1001 1001 1001 0110',
  1: '010 110 010 010 010 010 111',
  2: '0110 1001 0001 0010 0100 1000 1111',
  3: '1110 0001 0001 0110 0001 0001 1110',
  4: '0010 0110 1010 1010 1111 0010 0010',
  5: '1111 1000 1110 0001 0001 1001 0110',
  6: '0110 1000 1000 1110 1001 1001 0110',
  7: '1111 0001 0010 0010 0100 0100 0100',
  8: '0110 1001 1001 0110 1001 1001 0110',
  9: '0110 1001 1001 0111 0001 0001 0110',
  ':': '0 0 1 0 0 1 0',
  ',': '00 00 00 00 00 01 01 10',
  '.': '0 0 0 0 0 0 1',
  "'": '1 1 0 0 0 0 0',
  '-': '0 0 0 111 0 0 0',
  '?': '0110 1001 0001 0010 0100 0000 0100',
  '/': '001 001 010 010 010 100 100',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  '−': '0 0 0 11111 0 0 0',
  '×': '0 0 101 010 101 0 0',
  '!': '1 1 1 1 1 0 1',
  '(': '01 10 10 10 10 10 01',
  ')': '10 01 01 01 01 01 10',
  '%': '1001 1001 0010 0010 0100 1001 1001',
  '<': '0001 0011 0111 1111 0111 0011 0001',
  '>': '1000 1100 1110 1111 1110 1100 1000',
};
/** Strokes two dots wide need more room inside these letters. */
const BOLD_ROWS = {
  w: '0 0 1001001 1001001 1001001 1001001 0110110',
  W: '1000001 1000001 1000001 1001001 1001001 1010101 0100010',
  v: '0 0 10001 10001 10001 01010 00100',
  m: '0 0 1110110 1001001 1001001 1001001 1001001',
  M: '1000001 1100011 1010101 1001001 1000001 1000001 1000001',
  a: '0 0 01110 00001 01111 10001 01111',
  e: '0 0 01110 10001 11111 10000 01111',
  x: '0 0 10001 01010 00100 01010 10001',
};
/** Arrows, and a little coin that goes before an amount. */
export const COIN = '¢';
const COIN_WIDTH = 7;

interface Glyph {
  rows: string[];
  width: number;
}
const glyphs = (table: Record<string, string>): Map<string, Glyph> =>
  new Map(
    Object.entries(table).map(([char, glyph]) => {
      const rows = glyph.split(' ');
      return [char, { rows, width: Math.max(...rows.map((row) => row.length)) }];
    }),
  );
const GLYPHS = glyphs(GLYPH_ROWS);
const BOLD_GLYPHS = glyphs(BOLD_ROWS);
const SPACE = 3;

/** The characters to draw: accents off, a curly apostrophe made straight. */
const letters = (text: string): string[] => [
  ...text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('’', "'"),
];

export function glyphOf(char: string, bold = false): Glyph {
  const glyph = (bold ? BOLD_GLYPHS.get(char) : undefined) ?? GLYPHS.get(char);
  if (!glyph) throw new Error(`The HUD font has no "${char}"`);
  return glyph;
}

/** How far one character moves the next along. */
export function advance(char: string, bold = false): number {
  if (char === ' ') return SPACE;
  if (char === COIN) return COIN_WIDTH + 1;
  return glyphOf(char, bold).width + (bold ? 2 : 1);
}

export const textWidth = (text: string, bold = false): number =>
  letters(text).reduce((width, char) => width + advance(char, bold), -1);

/** Breaks a text into lines no wider than `width`, between words. */
export function wrapText(text: string, width: number, bold = false): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && textWidth(longer, bold) > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return [...lines, line];
}

/** Every dot of a text written from 0, 0, along each line of it. */
export function textDots(text: string, bold = false): { x: number; y: number }[] {
  const dots: { x: number; y: number }[] = [];
  let left = 0;
  for (const char of letters(text)) {
    if (char !== ' ' && char !== COIN)
      glyphOf(char, bold).rows.forEach((row, y) =>
        [...row].forEach((dot, i) => {
          if (dot === '1') dots.push({ x: left + i, y });
        }),
      );
    left += advance(char, bold);
  }
  return dots;
}

export interface TextStyle {
  bold?: boolean;
  /** A line round the letters, for text with nothing behind it. */
  outline?: string;
}

export function drawText(
  fill: Fill,
  text: string,
  x: number,
  y: number,
  color: string,
  { bold = false, outline }: TextStyle = {},
): void {
  const width = bold ? 2 : 1;
  const dots = textDots(text, bold);
  const coins: number[] = [];
  let left = x;
  for (const char of letters(text)) {
    if (char === COIN) coins.push(left);
    left += advance(char, bold);
  }
  if (outline) {
    for (const dot of dots) fill(x + dot.x - 1, y + dot.y - 1, width + 2, 4, outline);
    for (const coin of coins) fill(coin - 1, y - 1, 9, 10, outline);
  }
  for (const dot of dots) fill(x + dot.x, y + dot.y, width, 1, color);
  for (const coin of coins) drawCoin(fill, coin, y);
}

function drawCoin(fill: Fill, x: number, y: number): void {
  fill(x + 1, y, 5, 7, '#945124');
  fill(x, y + 1, 7, 5, '#945124');
  fill(x + 1, y + 1, 5, 5, '#f5a947');
  fill(x + 2, y + 1, 3, 1, '#fde3a0');
  fill(x + 1, y + 2, 1, 2, '#fde3a0');
  fill(x + 3, y + 2, 1, 3, '#945124');
}
