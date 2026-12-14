import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RECIPE_IDS } from '../../src/sim/recipes.ts';
import { createImage, getPixel, opaqueBounds, setPixel } from '../sprites/image.ts';
import {
  DISH_FRAME,
  DISH_ON_PLATE,
  gameFrame,
  parseDishPrompt,
  servedFrame,
  type LibraryDish,
} from './dishes.ts';

describe('parseDishPrompt', () => {
  it('takes the name before the dash as a camelCase id, the rest as the description', () => {
    expect(parseDishPrompt('Brain burger — a cheeseburger with a pink brain.')).toEqual({
      id: 'brainBurger',
      name: 'Brain burger',
      description: 'a cheeseburger with a pink brain.',
    });
  });

  it('drops a list number and punctuation from the id', () => {
    expect(parseDishPrompt('16. Zombie meatball sub — a sandwich.').id).toBe('zombieMeatballSub');
    expect(parseDishPrompt('Maggot mac-and-cheese — pasta.').id).toBe('maggotMacAndCheese');
  });
});

describe('gameFrame', () => {
  const RED = { r: 200, g: 0, b: 0 };
  const palette = [{ r: 255, g: 0, b: 0 }];

  it('snaps to the palette and stands the dish centred on the bottom row', () => {
    const img = createImage(16, 16);
    for (let y = 2; y < 6; y++) for (let x = 3; x < 9; x++) setPixel(img, x, y, { ...RED, a: 255 });
    const out = gameFrame(img, palette);
    expect([out.width, out.height]).toEqual([DISH_FRAME, DISH_FRAME]);
    expect(opaqueBounds(out)).toEqual({ x0: 7, y0: 16, x1: 12, y1: 19 });
    expect(getPixel(out, 7, 19)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
  });

  it('leaves an empty picture empty', () => {
    expect(opaqueBounds(gameFrame(createImage(16, 16), palette))).toBeNull();
  });
});

describe('servedFrame', () => {
  const RED = { r: 255, g: 0, b: 0, a: 255 };
  const WHITE = { r: 255, g: 255, b: 255, a: 255 };
  const plate = createImage(20, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) setPixel(plate, x, y, WHITE);
  const dish = createImage(DISH_FRAME, DISH_FRAME);
  for (let y = 16; y < 20; y++) for (let x = 7; x < 13; x++) setPixel(dish, x, y, RED);

  it('stands the dish on its plate, the plate on the bottom row', () => {
    const out = servedFrame(dish, plate);
    expect(opaqueBounds(out)).toEqual({ x0: 0, y0: 8, x1: 19, y1: 19 });
    const bottom = DISH_FRAME - DISH_ON_PLATE;
    expect(getPixel(out, 7, bottom - 1)).toEqual(RED);
    expect(getPixel(out, 7, bottom)).toEqual(WHITE);
    expect(getPixel(out, 6, bottom - 1)).toEqual(WHITE);
  });

  it('refuses a dish too tall to fit above its plate', () => {
    const tall = createImage(DISH_FRAME, DISH_FRAME);
    for (let y = 0; y < 20; y++) setPixel(tall, 10, y, RED);
    expect(() => servedFrame(tall, plate)).toThrow(/won't fit on its plate/);
  });
});

describe('the dish library', () => {
  it('has a picture for every recipe (a dish’s id is its recipe id)', () => {
    const list = join(
      import.meta.dirname,
      '..',
      '..',
      'art',
      'final',
      'dish-library',
      'dishes.json',
    );
    const ids = (JSON.parse(readFileSync(list, 'utf8')) as LibraryDish[]).map((d) => d.id);
    for (const id of RECIPE_IDS) expect(ids).toContain(id);
  });
});
