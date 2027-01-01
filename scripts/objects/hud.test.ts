import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BOOKCASE_IMAGES,
  BOOKCASE_IMAGES_URL,
  BRAIN_FOLDS_URL,
  ENCYCLOPEDIA_IMAGES,
  ENCYCLOPEDIA_IMAGES_URL,
  HUD_IMAGES,
  HUD_IMAGES_URL,
  QUEST_IMAGES,
  QUEST_IMAGES_URL,
  SHOP_IMAGES,
  SHOP_IMAGES_URL,
  type HudImage,
} from '../../src/game/artUrls.ts';
import {
  drawPixels,
  feetOf,
  outlined,
  withoutOutline,
  type Fill,
  type Pixels,
} from '../../src/game/ui/shelf/pixels.ts';
import { BOOK_PIXELS } from '../../src/game/ui/shelf/spines.ts';
import {
  bookRow,
  BUTTON_RECTS,
  jarLift,
  LEFT,
  paintLeft,
  paintOverJar,
  paintRight,
  RIGHT,
  type ShelfArt,
  type ShelfStatus,
  type Touch,
} from '../../src/game/ui/shelf/paintShelf.ts';
import { paintQuestShelf, QUEST_SHELF, questShelf } from '../../src/game/ui/shelf/questShelf.ts';
import { drawNail, drawSheet, drawStamp, paintBoard } from '../../src/game/ui/quests/boardArt.ts';
import { getPixel, readPng, type Image } from '../sprites/image.ts';
import { HUD_SOURCES } from './hudSources.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const approved = (name: HudImage) => join(ROOT, 'art', 'final', HUD_SOURCES[name]);
const palette = new Set(
  readFileSync(join(ROOT, 'art', 'palette.hex'), 'utf8')
    .split(/\s+/)
    .filter(Boolean)
    .map((hex) => `#${hex}`),
);

function pixels(img: Image, x0 = 0, y0 = 0, w = img.width, h = img.height): Pixels {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const { r, g, b, a } = getPixel(img, x0 + x, y0 + y);
      return a ? `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}` : null;
    }),
  );
}
const picture = (name: HudImage) => pixels(readPng(approved(name)));
const OBJECTS = ['brain', 'bell', 'bag', 'sign', 'sign-on', 'top-hat'] as const;

const art: ShelfArt = {
  brain: withoutOutline(picture('brain')),
  bell: withoutOutline(picture('bell')),
  bag: withoutOutline(picture('bag')),
  sign: withoutOutline(picture('sign')),
  signOn: withoutOutline(picture('sign-on')),
  topHat: withoutOutline(picture('top-hat')),
  coins: pixels(readPng(approved('coins')), 1, 2, 21, 20),
};
const untouched: Touch = { hovered: null, pressed: null, focused: null };
const status: ShelfStatus = {
  coins: 8011,
  brains: 3,
  books: ['graveyardGrill', 'deadOfMorning'],
  parcel: null,
  booksOut: false,
  editing: false,
  bell: { state: 'ready', leftMs: 0 },
};

/** Paints onto a plain grid of colours, cut off at its edges like a canvas. */
function painted({ w, h }: { w: number; h: number }, paint: (fill: Fill) => void): string[][] {
  const grid = Array.from({ length: h }, () => new Array<string>(w).fill(''));
  paint((x, y, fw, fh, color) => {
    for (let j = Math.max(0, y); j < Math.min(h, y + fh); j++)
      for (let i = Math.max(0, x); i < Math.min(w, x + fw); i++) grid[j]![i] = color;
  });
  return grid;
}
const right = (change: Partial<ShelfStatus> = {}, touch: Partial<Touch> = {}) =>
  painted(RIGHT, (fill) =>
    paintRight(fill, art, { ...status, ...change }, { ...untouched, ...touch }),
  );
const jarFeet = feetOf([...Array.from({ length: 86 }, () => ['#0e0b14'])]);
const left = (bell: ShelfStatus['bell'], touch: Partial<Touch> = {}) =>
  painted(LEFT, (fill) => paintLeft(fill, art, jarFeet, bell, { ...untouched, ...touch }));

describe('HUD art', () => {
  it.each(HUD_IMAGES)('%s in public/assets is the approved file', (name) => {
    const served = readFileSync(join(ROOT, 'public', HUD_IMAGES_URL, `${name}.png`));
    expect(served.equals(readFileSync(approved(name)))).toBe(true);
  });

  it.each(OBJECTS)('%s uses palette colours and keeps its outline when it is redrawn', (name) => {
    const all = picture(name);
    expect(all.flat().filter((color) => color && !palette.has(color))).toEqual([]);
    expect(outlined(withoutOutline(all))).toEqual(all);
  });
});

describe.each([
  { screen: 'bookcase', names: BOOKCASE_IMAGES, url: BOOKCASE_IMAGES_URL },
  { screen: 'shop', names: SHOP_IMAGES, url: SHOP_IMAGES_URL },
  { screen: 'encyclopedia', names: ENCYCLOPEDIA_IMAGES, url: ENCYCLOPEDIA_IMAGES_URL },
  { screen: 'quests', names: QUEST_IMAGES, url: QUEST_IMAGES_URL },
])('$screen art', ({ screen, names, url }) => {
  it.each(names)('%s in public/assets is the approved file, in palette colours', (name) => {
    const file = join(ROOT, 'art', 'final', screen, `${name}.png`);
    const served = readFileSync(join(ROOT, 'public', url, `${name}.png`));
    expect(served.equals(readFileSync(file))).toBe(true);
    const colors = pixels(readPng(file)).flat();
    expect(colors.filter((color) => color && !palette.has(color))).toEqual([]);
  });
});

describe('shop art', () => {
  it("the merchant's frames are the same size, so he doesn't move when he blinks or talks", () => {
    const size = (name: string) => {
      const { width, height } = readPng(join(ROOT, 'art', 'final', 'shop', `${name}.png`));
      return { width, height };
    };
    expect(size('merchant-blink')).toEqual(size('merchant'));
    expect(size('merchant-talk')).toEqual(size('merchant'));
  });
});

describe('brain art', () => {
  const folder = join(ROOT, 'art', 'final', 'brain');

  it('the folds in public/assets, and which patch is whose, are the approved files', () => {
    const served = readFileSync(join(ROOT, 'public', BRAIN_FOLDS_URL));
    expect(served.equals(readFileSync(join(folder, 'folds.png')))).toBe(true);
    const patches = readFileSync(join(ROOT, 'src/game/ui/brain/folds.json'), 'utf8');
    expect(JSON.parse(patches)).toEqual(
      JSON.parse(readFileSync(join(folder, 'folds.json'), 'utf8')),
    );
  });

  it('the brain they were traced from is in palette colours', () => {
    const colors = pixels(readPng(join(folder, 'brain.png'))).flat();
    expect(colors.filter((color) => color && !palette.has(color))).toEqual([]);
  });
});

describe('the painted shelves', () => {
  it('use only palette colours, in every state', () => {
    const pictures = [
      right(),
      right({ editing: true, brains: 0 }, { hovered: 'cook', focused: 'brains' }),
      right({}, { hovered: 'shop', pressed: 'shop' }),
      right({ parcel: { book: 'sweetRotSweets', isNew: true } }),
      left({ state: 'ready', leftMs: 0 }, { hovered: 'bell', focused: 'bell' }),
      left({ state: 'rush', leftMs: 45_000 }),
      left({ state: 'cooldown', leftMs: 540_000 }),
      left(null, { pressed: 'guests', focused: 'guests' }),
      painted(LEFT, (fill) => paintOverJar(fill, true)),
    ];
    const used = new Set(pictures.flat(2).filter(Boolean));
    expect([...used].filter((color) => !palette.has(color))).toEqual([]);
  });

  const quests = (screenW: number, isUnderJar: boolean, touch: Partial<Touch> = {}) => {
    const shelf = questShelf(screenW, isUnderJar);
    const grid = painted(QUEST_SHELF, (fill) =>
      paintQuestShelf(fill, shelf, art.topHat, isUnderJar ? 'Done' : 'New', {
        ...untouched,
        ...touch,
      }),
    );
    return { shelf, grid };
  };

  it("use only palette colours for the quest board and the hat's shelf", () => {
    const sheet = { x: 2, y: 2, w: 95, h: 112 };
    const pictures = [
      quests(640, false, { hovered: 'quests', focused: 'quests' }).grid,
      quests(195, true, { pressed: 'quests' }).grid,
      painted({ w: 436, h: 236 }, (fill) =>
        paintBoard(fill, { w: 436, h: 236, roof: 22, foot: 44 }),
      ),
      painted({ w: 110, h: 120 }, (fill) => {
        drawSheet(fill, sheet, true);
        drawNail(fill, 50, 3);
        drawStamp(fill, 50, 60, 'Paid');
      }),
    ];
    const used = new Set(pictures.flat(2).filter(Boolean));
    expect([...used].filter((color) => !palette.has(color))).toEqual([]);
  });

  it("leave the Edit sign clear of the hat's shelf on every upright phone", () => {
    for (const phone of [360, 375, 390, 412, 430, 570]) {
      const { shelf } = quests(phone / 2, true);
      expect(shelf.rect.w * 2).toBeGreaterThanOrEqual(38);
      expect(shelf.w).toBeGreaterThanOrEqual(art.topHat[0]!.length + 2);
      expect(shelf.rect.w).toBeLessThanOrEqual(phone / 2 - RIGHT.w + BUTTON_RECTS.edit.x);
    }
  });

  it('lift the jar when it is pointed at, and give it a sticker only for someone new', () => {
    const lift = (touch: Partial<Touch>) => jarLift({ ...untouched, ...touch });
    expect(lift({ hovered: 'guests' })).toBeGreaterThan(0);
    expect(lift({ hovered: 'guests', pressed: 'guests' })).toBeLessThan(0);
    expect(lift({ hovered: 'bell' })).toBe(0);
    const over = (isNew: boolean) => painted(LEFT, (fill) => paintOverJar(fill, isNew)).flat();
    expect(over(true).some(Boolean)).toBe(true);
    expect(over(false).some(Boolean)).toBe(false);
  });

  it('stand every object on its shelf: its lowest pixel meets its shadow', () => {
    const grid = right();
    // Straight under the middle of each object: outline, then shadow, then the shelf's front lip.
    for (const [button, shelf] of [
      ['shop', RIGHT.h - 14],
      ['edit', RIGHT.h - 14],
      ['brains', RIGHT.h - 69],
    ] as const) {
      const { x, w } = BUTTON_RECTS[button];
      const middle = Math.floor(x + w / 2);
      expect([shelf - 2, shelf - 1].map((y) => grid[y]![middle])).toEqual(['#0e0b14', '#3b2418']);
    }
  });

  it('draw objects inside the area that can be pressed', () => {
    for (const [button, picture, view] of [
      ['shop', art.bag, RIGHT],
      ['edit', art.sign, RIGHT],
      ['brains', art.brain, RIGHT],
      ['bell', art.bell, LEFT],
    ] as const) {
      const rect = BUTTON_RECTS[button];
      expect(rect.w).toBeGreaterThanOrEqual(picture[0]!.length + 2);
      expect(rect.h).toBeGreaterThanOrEqual(picture.length + 2);
      expect(rect.x + rect.w).toBeLessThanOrEqual(view.w);
      expect(rect.y + rect.h).toBeLessThanOrEqual(view.h);
    }
  });

  it('show each change: books, brains, Edit, coins, a bell', () => {
    const plain = right();
    for (const change of [
      { books: [...status.books, 'necronomicuisine' as const] },
      { parcel: { book: 'sweetRotSweets' as const, isNew: false } },
      { booksOut: true },
      { brains: 0 },
      { brains: 1 },
      { editing: true },
      { coins: 1_275_000 },
    ])
      expect(right(change)).not.toEqual(plain);
    expect(left(null)).not.toEqual(left({ state: 'ready', leftMs: 0 }));
  });

  it('stand a parcel as tall as the books beside them', () => {
    const height = (pixels: Pixels) => pixels.length;
    const row = bookRow({
      books: ['graveyardGrill'],
      parcel: { book: 'witchsCauldron', isNew: true },
    });
    expect(row.map(({ id }) => id)).toEqual(['graveyardGrill', 'witchsCauldron', null]);
    expect(height(row[1]!.pixels)).toBe(height(row[0]!.pixels));
    expect(row[1]!.pixels[0]!.length).toBeGreaterThan(BOOK_PIXELS.witchsCauldron[0]!.length);
  });

  it('fit all seven books within Cook', () => {
    const all = [
      'graveyardGrill',
      'deadOfMorning',
      'sweetRotSweets',
      'butchersCrypt',
      'witchsCauldron',
      'gutNoodleHouse',
      'necronomicuisine',
    ] as const;
    const [one, seven] = [right({ books: all.slice(0, 1) }), right({ books: all })];
    const changed = one.flatMap((row, y) =>
      row.flatMap((color, x) => (color === seven[y]![x] ? [] : [x])),
    );
    const { x, w } = BUTTON_RECTS.cook;
    expect(Math.min(...changed)).toBeGreaterThanOrEqual(x - 1); // the first book's outline
    expect(Math.max(...changed)).toBeLessThan(x + w + 3); // a shadow falls to the right
  });
});

describe('pixel pictures', () => {
  it('paints each coloured pixel and leaves the rest', () => {
    const grid = painted({ w: 3, h: 2 }, (fill) =>
      drawPixels(
        fill,
        [
          ['#fff', null],
          [null, '#000'],
        ],
        1,
        0,
      ),
    );
    expect(grid).toEqual([
      ['', '#fff', ''],
      ['', '', '#000'],
    ]);
  });

  it('finds what a picture stands on', () => {
    const { floor, columns } = feetOf([
      ['a', 'a', null],
      ['a', null, null],
    ]);
    expect(floor).toBe(1);
    expect(columns).toEqual([
      { x: 0, y: 1 },
      { x: 1, y: 0 },
    ]);
  });
});
