import { describe, expect, it } from 'vitest';
import { drawText, textWidth } from './font';

function render(text: string, bold = false): string[] {
  const rows = Array.from({ length: 9 }, () => new Array<string>(textWidth(text, bold)).fill('.'));
  drawText((x, y, w) => rows[y]!.fill('#', x, x + w), text, 0, 0, 'ink', { bold });
  return rows.map((row) => row.join(''));
}

describe('the HUD font', () => {
  it('draws letters, with tails below the line', () => {
    expect(render('ig')).toEqual([
      '#.....',
      '......',
      '#..###',
      '#.#..#',
      '#.#..#',
      '#.#..#',
      '#..###',
      '.....#',
      '...##.',
    ]);
  });

  it('is two dots wide when bold, and as wide as it says', () => {
    expect(render('1', true)[0]).toBe('.##.');
    expect(textWidth('Cook', true)).toBe(textWidth('Cook') + 4 - 1 + 1);
  });

  it('has everything the shelves write', () => {
    for (const text of [
      'Cook',
      'Shop',
      'Brains',
      'Ring',
      '1 pt',
      '12 pts',
      '0:45',
      '8,011',
      '1.27M',
      '2B',
    ])
      expect(textWidth(text)).toBeGreaterThan(0);
    expect(() => textWidth('é')).toThrow('no "é"');
  });
});
