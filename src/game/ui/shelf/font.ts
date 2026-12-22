import type { Fill } from './pixels';

/**
 * The HUD's hand-drawn pixel font: 7 rows for a capital or digit, 9 with a tail. Each glyph is its
 * rows from the top ('0' for an empty one). Only the characters the shelves need.
 */
const GLYPH_ROWS = {
  C: '01110 10001 10000 10000 10000 10001 01110',
  S: '01111 10000 10000 01110 00001 00001 11110',
  B: '11110 10001 10001 11110 10001 10001 11110',
  R: '11110 10001 10001 11110 10100 10010 10001',
  M: '10001 11011 10101 10101 10001 10001 10001',
  L: '1000 1000 1000 1000 1000 1000 1111',
  o: '0 0 0110 1001 1001 1001 0110',
  k: '1000 1000 1001 1010 1100 1010 1001',
  h: '1000 1000 1110 1001 1001 1001 1001',
  p: '0 0 1110 1001 1001 1001 1110 1000 1000',
  r: '0 0 101 110 100 100 100',
  a: '0 0 0110 0001 0111 1001 0111',
  i: '1 0 1 1 1 1 1',
  n: '0 0 1110 1001 1001 1001 1001',
  s: '0 0 0111 1000 0110 0001 1110',
  g: '0 0 0111 1001 1001 1001 0111 0001 0110',
  t: '010 010 111 010 010 010 011',
  u: '0 0 1001 1001 1001 1001 0111',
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
} as const;

const GLYPHS = new Map(
  Object.entries(GLYPH_ROWS).map(([char, glyph]) => {
    const rows = glyph.split(' ');
    return [char, { rows, width: Math.max(...rows.map((row) => row.length)) }];
  }),
);
const SPACE = 3;

/** How far one character moves the next along. */
function advance(char: string, bold: boolean): number {
  if (char === ' ') return SPACE;
  const glyph = GLYPHS.get(char);
  if (!glyph) throw new Error(`The HUD font has no "${char}"`);
  return glyph.width + (bold ? 2 : 1);
}

export const textWidth = (text: string, bold = false): number =>
  [...text].reduce((width, char) => width + advance(char, bold), -1);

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
  const dots: { x: number; y: number }[] = [];
  let left = x;
  for (const char of text) {
    GLYPHS.get(char)?.rows.forEach((row, j) =>
      [...row].forEach((dot, i) => {
        if (dot === '1') dots.push({ x: left + i, y: y + j });
      }),
    );
    left += advance(char, bold);
  }
  if (outline) for (const dot of dots) fill(dot.x - 1, dot.y - 1, width + 2, 4, outline);
  for (const dot of dots) fill(dot.x, dot.y, width, 1, color);
}
