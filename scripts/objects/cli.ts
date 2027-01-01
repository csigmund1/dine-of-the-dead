/**
 * Dish library commands (see docs/art-style.md):
 *
 *   node scripts/objects/cli.ts import <folder…>  add the dishes of unzipped PixelLab exports to
 *                                                 art/final/dish-library, then build
 *   node scripts/objects/cli.ts build             write the in-game dish frames, each dish on its
 *                                                 plate (art/final/dishes), the cookbook's pictures
 *                                                 without the plate (public/assets/dishes), the
 *                                                 cookbook covers (public/assets/cookbooks), and
 *                                                 the /objects page's files
 *   node scripts/objects/cli.ts hud               copy the HUD's approved art to public/assets/hud
 *   node scripts/objects/cli.ts bookcase          copy the cookbook screen's approved art to
 *                                                 public/assets/bookcase
 *   node scripts/objects/cli.ts brain             copy the brain screen's folds to public/assets/brain
 *   node scripts/objects/cli.ts shop              copy the shop's approved art to public/assets/shop
 *   node scripts/objects/cli.ts encyclopedia      copy the zombie scrapbook's approved art to
 *                                                 public/assets/encyclopedia
 *   node scripts/objects/cli.ts quests            copy the quest board's art to public/assets/quests
 *
 * After build, `npm run sprites:pack dishes` packs the in-game frames. The plates themselves are
 * art/final/plates (the `plates` sprite, drawn by art/tools/draw-plates.py).
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { readPng, writePng } from '../sprites/image.ts';
import { parsePalette } from '../sprites/palette.ts';
import { gameFrame, parseDishPrompt, servedFrame, type LibraryDish } from './dishes.ts';
import {
  BOOKCASE_IMAGES,
  BOOKCASE_IMAGES_URL,
  BRAIN_FOLDS_URL,
  COVER_IMAGES_URL,
  DISH_IMAGES_URL,
  ENCYCLOPEDIA_IMAGES,
  ENCYCLOPEDIA_IMAGES_URL,
  HUD_IMAGES,
  HUD_IMAGES_URL,
  QUEST_IMAGES,
  QUEST_IMAGES_URL,
  SHOP_IMAGES,
  SHOP_IMAGES_URL,
} from '../../src/game/artUrls.ts';
import { HUD_SOURCES } from './hudSources.ts';
import type { ObjectsIndex, PlateEntry } from '../../src/preview/objectsIndex.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const ART = join(ROOT, 'art');
const LIBRARY = join(ART, 'final', 'dish-library');
const LIST = join(LIBRARY, 'dishes.json');
const OUT = join(ROOT, 'public', 'assets', 'objects');
const PLATES = join(ART, 'final', 'plates');
const COVERS = join(ART, 'final', 'cookbooks');
/** The `plates` sprite's frames, as the /objects page lists them. */
const PLATE_LIST: PlateEntry[] = [
  {
    id: 'clean',
    name: 'Plate',
    description: 'Under every serving: on the counter, carried, eaten from.',
  },
  { id: 'dirty', name: 'Dirty plate', description: 'Left on the table by a zombie who has eaten.' },
];

interface PixelLabExport {
  objects: { prompt: string; rotations: Record<string, string> }[];
}

function readLibrary(): LibraryDish[] {
  return existsSync(LIST) ? (JSON.parse(readFileSync(LIST, 'utf8')) as LibraryDish[]) : [];
}

function importExports(folders: string[]): void {
  const byId = new Map(readLibrary().map((d) => [d.id, d]));
  mkdirSync(LIBRARY, { recursive: true });
  for (const folder of folders) {
    const meta = JSON.parse(readFileSync(join(folder, 'metadata.json'), 'utf8')) as PixelLabExport;
    for (const object of meta.objects) {
      const dish = parseDishPrompt(object.prompt);
      const [picture] = Object.values(object.rotations);
      if (!picture) throw new Error(`${dish.name}: no picture in ${folder}`);
      const dir = join(folder, 'objects', basename(picture, '.png'));
      copyFileSync(join(dir, picture), join(LIBRARY, `${dish.id}.png`));
      byId.set(dish.id, dish);
    }
  }
  const list = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(LIST, `${JSON.stringify(list, null, 2)}\n`);
  console.log(`art/final/dish-library: ${list.length} dishes`);
}

function build(): void {
  const palette = parsePalette(readFileSync(join(ART, 'palette.hex'), 'utf8'));
  const frames = join(ART, 'final', 'dishes');
  const pictures = join(ROOT, 'public', DISH_IMAGES_URL);
  const covers = join(ROOT, 'public', COVER_IMAGES_URL);
  for (const dir of [OUT, frames, pictures, covers]) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  }
  for (const dir of ['served', 'plates']) mkdirSync(join(OUT, dir));
  const plate = readPng(join(PLATES, 'clean-0.png'));
  for (const { id } of PLATE_LIST)
    copyFileSync(join(PLATES, `${id}-0.png`), join(OUT, 'plates', `${id}.png`));
  const dishes = readLibrary();
  for (const { id } of dishes) {
    const dish = gameFrame(readPng(join(LIBRARY, `${id}.png`)), palette);
    writePng(join(pictures, `${id}.png`), dish);
    writePng(join(frames, `${id}-0.png`), servedFrame(dish, plate));
    copyFileSync(join(frames, `${id}-0.png`), join(OUT, 'served', `${id}.png`));
  }
  for (const file of readdirSync(COVERS).filter((f) => f.endsWith('.png')))
    copyFileSync(join(COVERS, file), join(covers, file));
  const index: ObjectsIndex = { dishes, plates: PLATE_LIST };
  writeFileSync(join(OUT, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  console.log(
    `${dishes.length} dishes: art/final/dishes, public${DISH_IMAGES_URL}, public/assets/objects`,
  );
}

/** Fills a folder of public/assets with approved pictures; `sourceOf` is each one's file in art/final. */
function copyApproved<T extends string>(
  url: string,
  names: readonly T[],
  sourceOf: (name: T) => string,
): void {
  const folder = join(ROOT, 'public', url);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const name of names)
    copyFileSync(join(ART, 'final', sourceOf(name)), join(folder, `${name}.png`));
  console.log(`${names.length} pictures: public${url}`);
}

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case 'import':
    if (args.length === 0) throw new Error('Usage: import <folder…>');
    importExports(args);
    build();
    break;
  case 'build':
    build();
    break;
  case 'hud':
    copyApproved(HUD_IMAGES_URL, HUD_IMAGES, (name) => HUD_SOURCES[name]);
    break;
  case 'bookcase':
    copyApproved(BOOKCASE_IMAGES_URL, BOOKCASE_IMAGES, (name) => `bookcase/${name}.png`);
    break;
  case 'brain':
    copyApproved(dirname(BRAIN_FOLDS_URL), ['folds'], (name) => `brain/${name}.png`);
    break;
  case 'shop':
    copyApproved(SHOP_IMAGES_URL, SHOP_IMAGES, (name) => `shop/${name}.png`);
    break;
  case 'encyclopedia':
    copyApproved(
      ENCYCLOPEDIA_IMAGES_URL,
      ENCYCLOPEDIA_IMAGES,
      (name) => `encyclopedia/${name}.png`,
    );
    break;
  case 'quests':
    copyApproved(QUEST_IMAGES_URL, QUEST_IMAGES, (name) => `quests/${name}.png`);
    break;
  default:
    console.log(
      'Commands: import <folder…>, build, hud, bookcase, brain, shop, encyclopedia, quests',
    );
}
