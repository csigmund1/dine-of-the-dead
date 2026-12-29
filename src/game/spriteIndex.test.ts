import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { facingsOf, FURNITURE_SETS, ITEM_KINDS } from '../sim/items';
import { PLACE_ANIMATION } from '../sim/workers';
import { DISH_SPRITE } from './dishArt';
import {
  CHAIR_BACK_SPRITE,
  chairBackFrame,
  FURNITURE_SPRITE,
  furnitureFrame,
} from './furnitureArt';
import { RECIPE_IDS } from '../sim/recipes';
import { CUSTOMER_POSES, ZOMBIE_SPRITES } from './pose';
import { FIGURE_VIEWS } from './walkerView';
import {
  animationKeys,
  animationMs,
  findAnimation,
  gameSprites,
  phaserAnimKey,
  requireAnimation,
  spriteEntry,
  type SpriteAnimation,
  type SpriteEntry,
  type SpriteIndex,
} from './spriteIndex';

const anim = (base: string, direction: string | null, count: number, fps: number) =>
  ({
    key: direction ? `${base}-${direction}` : base,
    base,
    direction,
    frames: Array.from({ length: count }, (_, i) => `f${i}`),
    fps,
    loop: true,
  }) satisfies SpriteAnimation;

const entry: SpriteEntry = {
  image: 'w.png',
  atlas: 'w.json',
  frame: { w: 48, h: 48 },
  anchor: { x: 24, y: 46 },
  kind: 'character',
  animations: [anim('walk', 'se', 8, 8), anim('walk', 'ne', 8, 8), anim('fidget', 'se', 3, 3)],
};

describe('sprite index helpers', () => {
  it('finds an animation by name and direction', () => {
    expect(findAnimation(entry, 'walk', 'ne')).toBe(entry.animations[1]);
    expect(findAnimation(entry, 'fidget', 'ne')).toBeUndefined();
  });

  it('times one run through an animation', () => {
    expect(animationMs(anim('fidget', 'se', 3, 3))).toBe(1000);
    expect(animationMs(anim('walk', 'se', 8, 8))).toBe(1000);
  });

  it('names Phaser animations per sprite', () => {
    expect(phaserAnimKey('worker', anim('walk', 'se', 8, 8))).toBe('worker:walk-se');
  });

  it('gives the Phaser key of each pose in each view, and throws for a missing one', () => {
    expect(animationKeys('worker', entry, ['walk'], ['se', 'ne'])).toEqual({
      walk: { se: 'worker:walk-se', ne: 'worker:walk-ne' },
    });
    expect(() => animationKeys('worker', entry, ['fidget'], ['se', 'ne'])).toThrow(
      'The worker sprite has no fidget-ne animation',
    );
  });
});

describe('gameSprites', () => {
  it('leaves out drafts', () => {
    const index = { sprites: { worker: entry, 'worker-drafts': { ...entry, draft: true } } };
    expect(gameSprites(index).map(([name]) => name)).toEqual(['worker']);
  });
});

const packed = JSON.parse(readFileSync('public/assets/sprites/index.json', 'utf8')) as SpriteIndex;

const framesOf = (sprite: string): string[] =>
  (packed.sprites[sprite]?.animations.flatMap((a) => a.frames) ?? []).sort();

describe('the packed furniture sprite', () => {
  it('has exactly one frame per item kind, set and facing, and no others', () => {
    const expected = ITEM_KINDS.flatMap((kind) =>
      FURNITURE_SETS.flatMap((set) =>
        facingsOf(kind).map((facing) => furnitureFrame({ kind, set, facing })),
      ),
    );
    expect(framesOf(FURNITURE_SPRITE)).toEqual(expected.sort());
  });

  it('has a backrest for every set of chair seen from behind', () => {
    const expected = FURNITURE_SETS.flatMap((set) =>
      facingsOf('chair').flatMap((facing) => chairBackFrame({ kind: 'chair', set, facing }) ?? []),
    );
    expect(framesOf(CHAIR_BACK_SPRITE)).toEqual(expected.sort());
  });
});

describe('the packed worker sprite', () => {
  const index = packed;

  it.each(['se', 'ne'])('has the place-%s the sim times the handling by', (direction) => {
    const place = findAnimation(index.sprites.worker!, 'place', direction);
    expect(place?.frames).toHaveLength(PLACE_ANIMATION.frames);
    expect(place?.fps).toBe(PLACE_ANIMATION.fps);
  });
});

it('draws every packed zombie look (drafts under review are not looks yet)', () => {
  const zombies = gameSprites(packed)
    .map(([name]) => name)
    .filter((name) => name.startsWith('zombie'));
  expect([...ZOMBIE_SPRITES].sort()).toEqual(zombies.sort());
});

describe.each(ZOMBIE_SPRITES)('the packed %s sprite', (name) => {
  const zombie = spriteEntry(packed, name);

  it('has every pose the game draws a zombie with, in both drawn views', () => {
    expect(() => animationKeys(name, zombie, CUSTOMER_POSES, FIGURE_VIEWS)).not.toThrow();
  });

  it('sits still while waiting on the first frame of its looping eat', () => {
    for (const direction of FIGURE_VIEWS) {
      const eat = requireAnimation(name, zombie, 'eat', direction);
      expect(eat.loop).toBe(true);
      expect(findAnimation(zombie, 'sit', direction)?.frames).toHaveLength(1);
    }
  });
});

describe('the packed dishes sprite', () => {
  it('names one frame per recipe it draws, and draws Brain Burger', () => {
    const frames = packed.sprites[DISH_SPRITE]?.animations.flatMap((a) => a.frames) ?? [];
    for (const frame of frames) expect(RECIPE_IDS.map((id) => `${id}-0`)).toContain(frame);
    expect(frames).toContain('brainBurger-0');
  });
});
