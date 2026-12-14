import { describe, expect, it } from 'vitest';
import { DISH_SPRITE, drawnDishes, servingLook } from './dishArt';
import { TEX } from './placeholderArt';
import type { SpriteIndex } from './spriteIndex';

const BURGER = { texture: DISH_SPRITE, frame: 'brainBurger-0' };

describe('servingLook', () => {
  it('draws a recipe with a picture from the dishes sprite, the rest as the bowl', () => {
    const drawn = new Set(['brainBurger']);
    expect(servingLook('brainBurger', drawn)).toEqual(BURGER);
    expect(servingLook('fingerFries', drawn)).toEqual({ texture: TEX.bowl });
  });
});

describe('drawnDishes', () => {
  it('lists the recipes the packed dishes sprite has, or none without it', () => {
    const index = {
      sprites: {
        [DISH_SPRITE]: {
          image: 'd.png',
          atlas: 'd.json',
          frame: { w: 16, h: 16 },
          anchor: { x: 8, y: 16 },
          kind: 'object',
          animations: [
            {
              key: 'brainBurger',
              base: 'brainBurger',
              direction: null,
              frames: [],
              fps: 8,
              loop: true,
            },
          ],
        },
      },
    } satisfies SpriteIndex;
    expect(drawnDishes(index)).toEqual(new Set(['brainBurger']));
    expect(drawnDishes({ sprites: {} }).size).toBe(0);
  });
});
