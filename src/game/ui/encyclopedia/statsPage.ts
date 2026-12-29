import type { Side } from '../bookcase/leaves';
import { drawText, textWidth } from '../shelf/font';
import type { Fill, Rect } from '../shelf/pixels';
import { dashes, heading, TEXT, type Kit } from './bookArt';
import { INDENT, placeStats, type PlacedLine, type StatPage } from './statLines';

/** The Stats pages: Money on the left and Diner on the right, or one under the other. */
export function drawStats(
  fill: Fill,
  { layout }: Kit,
  stats: readonly StatPage[],
  side: Side,
  page: Rect,
): void {
  const { left, right, headings, rules, lines } = placeStats(layout, stats, side, page);
  for (const { title, y } of headings) heading(fill, { ...page, y }, title, true);
  for (const y of rules) dashes(fill, left, right, y);
  for (const line of lines) drawLine(fill, line, left, right);
}

/** A name, dots, and its value at the right edge. */
function drawLine(
  fill: Fill,
  { name, value, part, below, x, y, valueY }: PlacedLine,
  left: number,
  right: number,
): void {
  drawText(fill, name, x, y, part ? TEXT.soft : TEXT.ink);
  if (below) return drawText(fill, value, left + INDENT, valueY, TEXT.name);
  const bold = !part;
  const end = right - textWidth(value, bold);
  // Counted from the right edge, so that the dots of all lines stand under each other.
  const dots = Math.ceil((right - x - textWidth(name) - 5) / 4);
  for (let dot = right - 4 * dots; dot < end - 4; dot += 4) fill(dot, y + 6, 1, 1, TEXT.line);
  drawText(fill, value, end, y, part ? TEXT.soft : TEXT.name, { bold });
}
