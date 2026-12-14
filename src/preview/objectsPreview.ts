/**
 * Dev page (/objects.html): the plates, then every dish in the library (as the cookbook shows it
 * and as the game serves it, on its plate), shelved by cookbook with the level
 * each recipe is learned at. Reads public/assets/objects/index.json
 * (`node scripts/objects/cli.ts build`).
 */
import type { LibraryDish } from '../../scripts/objects/dishes.ts';
import { coverImageUrl, dishImageUrl } from '../game/artUrls';
import { el } from '../game/ui/dom';
import { BOOK_IDS, BOOKS } from '../sim/books';
import { RECIPES, type Recipe } from '../sim/recipes';
import { OBJECTS_URL, type ObjectsIndex, type PlateEntry } from './objectsIndex';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const zoom = byId<HTMLInputElement>('zoom');
const zoomValue = byId<HTMLSpanElement>('zoomValue');
const background = byId<HTMLSelectElement>('background');
const search = byId<HTMLInputElement>('search');
const status = byId<HTMLSpanElement>('status');
const root = byId<HTMLDivElement>('objects');

/** A picture shown at whole-pixel zoom. */
function picture(src: string, caption: string): HTMLElement {
  const figure = el('figure', {});
  const img = el('img', { src, alt: caption });
  img.addEventListener('load', () => sizeImage(img));
  figure.append(img, el('figcaption', { textContent: caption }));
  return figure;
}

function sizeImage(img: HTMLImageElement): void {
  img.style.width = `${img.naturalWidth * Number(zoom.value)}px`;
  img.style.height = `${img.naturalHeight * Number(zoom.value)}px`;
}

async function load(): Promise<void> {
  const res = await fetch(`${OBJECTS_URL}/index.json`);
  if (!res.ok) {
    status.textContent = 'No objects built yet: run node scripts/objects/cli.ts build';
    return;
  }
  const { dishes, plates } = (await res.json()) as ObjectsIndex;
  const unshelved = new Map(dishes.map((d) => [d.id, d]));
  const sections = [section('Plates', plates.map(plateCard))];
  for (const bookId of BOOK_IDS) {
    const book = BOOKS[bookId];
    const cards = book.recipes.flatMap((id) => {
      const dish = unshelved.get(id);
      unshelved.delete(id);
      return dish ? [card(dish, RECIPES[id])] : [];
    });
    const cover = objectCard(
      'cover',
      el('h3', { textContent: `${book.name} (cover)` }),
      { id: bookId, name: book.name, description: book.theme },
      [picture(coverImageUrl(bookId), 'cover')],
    );
    sections.push(section(`${book.name} — ${book.theme} (level ${book.level})`, [cover, ...cards]));
  }
  if (unshelved.size)
    sections.push(
      section(
        'Not in a cookbook',
        [...unshelved.values()].map((d) => card(d)),
      ),
    );
  root.replaceChildren(...sections);
  status.textContent = `${plates.length} plates, ${dishes.length} dishes in ${BOOK_IDS.length} cookbooks`;
}

function section(title: string, cards: HTMLElement[]): HTMLElement {
  const wrap = el('section', {});
  const grid = el('div', { className: 'grid' });
  grid.append(...cards);
  wrap.append(el('h2', { textContent: title }), grid);
  return wrap;
}

/** One dish: its name, id, pictures and what it is, with its recipe's name and level. */
function card(dish: LibraryDish, recipe?: Recipe): HTMLElement {
  const title = el('h3', { textContent: recipe?.name ?? dish.name });
  if (recipe)
    title.append(' ', el('span', { className: 'badge', textContent: `Lv ${recipe.level}` }));
  return objectCard('dish', title, dish, [
    picture(dishImageUrl(dish.id), 'cookbook'),
    picture(`${OBJECTS_URL}/served/${dish.id}.png`, 'served'),
  ]);
}

/** One plate of the `plates` sprite. */
const plateCard = (plate: PlateEntry): HTMLElement =>
  objectCard('plate', el('h3', { textContent: plate.name }), plate, [
    picture(`${OBJECTS_URL}/plates/${plate.id}.png`, 'in game'),
  ]);

/** A card (class `card` and `kind`) with a title, the object's id, its pictures and what it is; the search reads all of it. */
function objectCard(
  kind: 'dish' | 'plate' | 'cover',
  title: HTMLElement,
  object: Pick<LibraryDish, 'id' | 'name' | 'description'>,
  pictures: HTMLElement[],
): HTMLElement {
  const keywords = `${object.name} ${object.description} ${object.id}`.toLowerCase();
  const node = el('div', { className: `card ${kind}`, 'data-search': keywords });
  const pics = el('div', { className: 'pics' });
  pics.append(...pictures);
  node.append(
    title,
    el('div', { className: 'id', textContent: object.id }),
    pics,
    el('div', { className: 'desc', textContent: object.description }),
  );
  return node;
}

zoom.addEventListener('input', () => {
  zoomValue.textContent = `${zoom.value}×`;
  root.querySelectorAll('img').forEach(sizeImage);
});
background.addEventListener('change', () => {
  document.body.className = background.value;
});
search.addEventListener('input', () => {
  const query = search.value.trim().toLowerCase();
  root.querySelectorAll<HTMLElement>('.card').forEach((card) => {
    card.hidden = !card.dataset.search?.includes(query);
  });
});

void load();
