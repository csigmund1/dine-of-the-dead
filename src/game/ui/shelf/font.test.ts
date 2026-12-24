import { describe, expect, it } from 'vitest';
import { BOOKS } from '../../../sim/books';
import { RECIPES } from '../../../sim/recipes';
import { SECRET_DISHES } from '../../../sim/secretDishes';
import { SKILL_NODES } from '../../../sim/skillNodes';
import { COIN, drawText, textWidth, wrapText } from './font';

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
    expect(() => textWidth('€')).toThrow('no "€"');
  });

  it('has every sign the skill tree’s texts need', () => {
    for (const { name, text } of SKILL_NODES)
      for (const line of [name, text]) expect(textWidth(line)).toBeGreaterThan(0);
  });

  it('can write every name the cookbook does, plain and bold', () => {
    const names = [
      ...Object.values(BOOKS),
      ...Object.values(RECIPES),
      ...Object.values(SECRET_DISHES),
    ];
    for (const { name } of names)
      for (const bold of [false, true]) expect(textWidth(name, bold)).toBeGreaterThan(0);
  });

  it('leaves accents off, and draws a coin before an amount', () => {
    expect(render('Soufflé')).toEqual(render('Souffle'));
    expect(textWidth(`${COIN}5`)).toBe(8 + textWidth('5'));
  });

  it('breaks lines between words', () => {
    expect(wrapText('Bubbling Cauldron Stew', 60)).toEqual(['Bubbling', 'Cauldron Stew']);
    expect(wrapText('Bubbling Cauldron Stew', 500)).toEqual(['Bubbling Cauldron Stew']);
  });
});
