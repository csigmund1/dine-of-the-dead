import './hud.css'; // the general rules first, so the ones below win
import './cookbook.css';
import { BOOKS, type BookId } from '../../sim/books';
import { SHOP } from '../../sim/catalog';
import type { CookbookEntry, CookNowResult, SecretEntry, ShelfBook } from '../../sim/cookbook';
import type { StationKind } from '../../sim/items';
import { RECIPES } from '../../sim/recipes';
import { SECRET_BOOK, SECRET_BOOK_ID, SECRET_DISH_IDS } from '../../sim/secretDishes';
import { coverImageUrl, dishImageUrl } from '../artUrls';
import { formatDuration } from '../format';
import { button, el } from './dom';

/** Recipes on one page; a spread is two pages. */
const RECIPES_PER_PAGE = 2;
export const RECIPES_PER_SPREAD = 2 * RECIPES_PER_PAGE;

/** How many spreads a book of `recipes` recipes has. */
export const spreadCount = (recipes: number): number =>
  Math.max(1, Math.ceil(recipes / RECIPES_PER_SPREAD));

export interface ShelfActions {
  onOpen: (id: ShelfBook['id']) => void;
  onBuy: (id: BookId) => void;
  /** The shelf slid; `start` is the first book in view, to show the shelf there again. */
  onMove: (start: number) => void;
}

/** How many whole covers of `step` px (a cover and the gap after it) fit in `width` px. */
export const coversInView = (width: number, step: number, gap: number): number =>
  step > 0 ? Math.max(1, Math.floor((width + gap) / step)) : 1;

/** The furthest the shelf slides: the last book just in view. */
export const lastShelfStart = (books: number, inView: number): number =>
  Math.max(0, books - inView);

export interface BookActions {
  onBack: () => void;
  onPage: (spread: number) => void;
  onCook: (entry: CookbookEntry) => void;
}

/**
 * The shelf: every cookbook's cover in one row, each as tall as the shelf, starting at book
 * `start`. The arrows slide it one book at a time. An owned cover opens its book; the rest show
 * Buy or the level they go on sale at. `plaque` is the line over it.
 */
export function shelfView(
  level: number,
  books: ShelfBook[],
  actions: ShelfActions,
  plaque = 'Choose a cookbook',
  start = 0,
): HTMLElement {
  const root = el('div', { className: 'cookbook' });
  const track = el('ul', { className: 'cookbook-shelf' });
  for (const book of books) track.append(coverView(book, actions));

  const shelf = el('div', { className: 'cookbook-shelf-window' });
  shelf.append(track);
  const prev = button('◀', () => slide(-1));
  prev.setAttribute('aria-label', 'Previous book');
  const next = button('▶', () => slide(1));
  next.setAttribute('aria-label', 'Next book');
  prev.className = next.className = 'shelf-arrow';

  let first = start;
  /** Moves the track so book `first` leads the books in view, and greys out an arrow at either end. */
  const show = (): void => {
    const cover = track.firstElementChild?.getBoundingClientRect().width ?? 0;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = cover + gap;
    const inView = Math.min(books.length, coversInView(shelf.clientWidth, step, gap));
    const last = lastShelfStart(books.length, inView);
    first = Math.min(first, last);
    // The books in view are centred in the window.
    const margin = Math.max(0, (shelf.clientWidth - (inView * step - gap)) / 2);
    track.style.transform = `translateX(${margin - first * step}px)`;
    prev.disabled = first === 0;
    next.disabled = first >= last;
  };
  const slide = (by: number): void => {
    first = Math.max(0, first + by);
    track.classList.add('sliding');
    show();
    actions.onMove(first);
  };
  // Lays out once the panel is on screen, and again whenever the window changes size.
  new ResizeObserver(show).observe(shelf);

  const row = el('div', { className: 'cookbook-shelf-row' });
  row.append(prev, shelf, next);
  const learned = books.reduce((n, b) => n + b.learned, 0);
  root.append(headerRow(`Dishes learned: ${learned}`, plaque, level), row);
  return root;
}

/** One cover: owned ones open their book, the rest show Buy or their level over the art. */
function coverView(book: ShelfBook, actions: ShelfActions): HTMLElement {
  if (book.id === SECRET_BOOK_ID) return secretCoverView(book, actions);
  // Not the secret book, so a cookbook (ShelfBook's id is not narrowed by the check above).
  const id = book.id as BookId;
  const { name, theme, price, recipes, level } = BOOKS[id];
  const owned = book.result === 'owned';
  const cover = el('li', {
    className: owned ? 'book-cover' : 'book-cover unowned',
    title: `${name}: ${theme}`,
  });
  // The cover art carries the title; the name is there for screen readers and tests.
  const art = el('img', { className: 'book-art', src: coverImageUrl(id), alt: '' });
  const label = el('strong', { className: 'visually-hidden', textContent: name });
  if (owned) {
    const open = button('', () => actions.onOpen(id));
    open.className = 'book-open';
    open.setAttribute('aria-label', `Open ${name}`);
    open.append(art);
    const percent = Math.round((100 * book.learned) / recipes.length);
    cover.append(open, el('span', { className: 'book-progress', textContent: `${percent}%` }));
  } else {
    const band = el('div', { className: 'book-band' });
    if (book.result === 'needsLevel') {
      band.append(el('span', { textContent: `🔒 Level ${level}` }));
    } else {
      const buy = button(`Buy · ${price} coins`, () => actions.onBuy(id));
      buy.disabled = book.result !== 'ok';
      band.append(buy);
    }
    cover.append(art, band);
  }
  cover.append(label);
  return cover;
}

/**
 * The Necronomicuisine's cover. It has no art yet, so it is a plain panel with its name; it is
 * never for sale, and opens to show the secret dishes found so far.
 */
function secretCoverView(book: ShelfBook, actions: ShelfActions): HTMLElement {
  const cover = el('li', {
    className: 'book-cover secret',
    title: `${SECRET_BOOK.name}: ${SECRET_BOOK.theme}`,
  });
  const open = button('', () => actions.onOpen(SECRET_BOOK_ID));
  open.className = 'book-open';
  open.setAttribute('aria-label', `Open ${SECRET_BOOK.name}`);
  open.append(el('span', { className: 'book-placeholder', textContent: SECRET_BOOK.name }));
  const band = el('div', { className: 'book-band' });
  band.append(el('span', { textContent: `Found: ${book.learned}/${SECRET_DISH_IDS.length}` }));
  cover.append(open, band);
  return cover;
}

/** An open book: one two-page spread of its recipes, with Back and page arrows. */
export function bookView(
  level: number,
  book: BookId,
  entries: CookbookEntry[],
  spread: number,
  actions: BookActions,
): HTMLElement {
  const root = el('div', { className: 'cookbook' });
  const back = button('◀ Back', actions.onBack);
  back.className = 'cookbook-back';
  const known = entries.filter((e) => e.known).length;
  const total = spreadCount(entries.length);
  root.append(
    back,
    headerRow(`Dishes learned: ${known}/${entries.length}`, BOOKS[book].name, level),
    spreadPages(entries, spread, (entry) => recipeRow(entry, actions.onCook)),
    pageNav(spread, total, actions.onPage),
  );
  return root;
}

/**
 * The Necronomicuisine open: one spread of its secret dishes. Nothing here can be cooked; a dish
 * shows its name and price once the Wandering Chef has brought it.
 */
export function secretBookView(
  level: number,
  entries: SecretEntry[],
  spread: number,
  actions: Pick<BookActions, 'onBack' | 'onPage'>,
): HTMLElement {
  const root = el('div', { className: 'cookbook' });
  const back = button('◀ Back', actions.onBack);
  back.className = 'cookbook-back';
  const found = entries.filter((e) => e.discovered).length;
  root.append(
    back,
    headerRow(`Dishes found: ${found}/${entries.length}`, SECRET_BOOK.name, level),
    spreadPages(entries, spread, secretRow),
    pageNav(spread, spreadCount(entries.length), actions.onPage),
  );
  return root;
}

/** One spread of `items` as two pages of rows; `row` draws each item. */
function spreadPages<T>(items: T[], spread: number, row: (item: T) => HTMLElement): HTMLElement {
  const shown = items.slice(spread * RECIPES_PER_SPREAD, (spread + 1) * RECIPES_PER_SPREAD);
  const pages = el('div', { className: 'cookbook-spread' });
  for (const half of [shown.slice(0, RECIPES_PER_PAGE), shown.slice(RECIPES_PER_PAGE)]) {
    const page = el('ul', { className: 'cookbook-page' });
    for (const item of half) page.append(row(item));
    pages.append(page);
  }
  return pages;
}

/** Page arrows and the page count under a spread. */
function pageNav(spread: number, total: number, onPage: (spread: number) => void): HTMLElement {
  const prev = button('◀', () => onPage(spread - 1));
  prev.disabled = spread === 0;
  prev.setAttribute('aria-label', 'Previous page');
  const next = button('▶', () => onPage(spread + 1));
  next.disabled = spread >= total - 1;
  next.setAttribute('aria-label', 'Next page');
  const nav = el('div', { className: 'cookbook-nav' });
  nav.append(prev, el('span', { textContent: `Page ${spread + 1} of ${total}` }), next);
  return nav;
}

function headerRow(learned: string, plaque: string, level: number): HTMLElement {
  const row = el('div', { className: 'cookbook-header' });
  row.append(
    el('span', { textContent: learned }),
    el('span', { className: 'cookbook-plaque', textContent: plaque }),
    el('span', { textContent: `Level ${level}` }),
  );
  return row;
}

/** One recipe on a page: its picture and numbers with a Cook button, or locked with its level. */
function recipeRow(entry: CookbookEntry, onCook: (entry: CookbookEntry) => void): HTMLElement {
  const recipe = RECIPES[entry.id];
  const row = el('li', { className: entry.known ? 'cookbook-recipe' : 'cookbook-recipe locked' });
  const picture = el('div', { className: 'dish-frame' });
  picture.append(el('img', { src: dishImageUrl(entry.id), alt: '' }));
  const text = el('div', { className: 'recipe-text' });
  if (entry.known) {
    const earns = entry.servings * recipe.price;
    text.append(
      el('strong', { textContent: recipe.name }),
      el('span', {
        textContent: `Time ${formatDuration(entry.cookMs)} · Servings ${entry.servings}`,
      }),
      el('span', { textContent: `Earns ${earns} coins and ${recipe.xp} XP` }),
      el('span', { className: 'recipe-equipment', textContent: SHOP[recipe.equipment].name }),
    );
    const cook = button(`Cook · ${entry.cost} coins`, () => onCook(entry));
    cook.disabled = entry.cook !== 'ok';
    const why = cookBlocked(entry.cook, recipe.equipment);
    if (why) cook.title = why;
    text.append(cook);
    if (why) text.append(el('span', { className: 'recipe-why', textContent: why }));
  } else {
    text.append(
      el('strong', { textContent: '???' }),
      el('span', { className: 'recipe-lock', textContent: `🔒 Recipe Lv ${recipe.level}` }),
    );
  }
  row.append(picture, text);
  return row;
}

/** One secret dish on a page: its picture, name and price once found, else ??? with its level. */
function secretRow(entry: SecretEntry): HTMLElement {
  const row = el('li', {
    className: entry.discovered ? 'cookbook-recipe' : 'cookbook-recipe locked',
  });
  const picture = el('div', { className: 'dish-frame' });
  picture.append(
    el('span', { className: 'dish-placeholder', textContent: entry.discovered ? '🍽' : '?' }),
  );
  const text = el('div', { className: 'recipe-text' });
  if (entry.discovered) {
    text.append(
      el('strong', { textContent: entry.name }),
      el('span', { textContent: `Price ${entry.price} coins per serving` }),
      el('span', { className: 'recipe-equipment', textContent: 'Brought by the Wandering Chef' }),
    );
  } else {
    text.append(
      el('strong', { textContent: '???' }),
      el('span', { className: 'recipe-lock', textContent: `🔒 Recipe Lv ${entry.level}` }),
    );
  }
  row.append(picture, text);
  return row;
}

/** Why the Cook button is greyed out, or null if it isn't. */
export function cookBlocked(result: CookNowResult, equipment: StationKind): string | null {
  switch (result) {
    case 'ok':
      return null;
    case 'noFreeStation':
      return `No free ${SHOP[equipment].name.toLowerCase()}`;
    case 'notEnoughCoins':
      return 'Not enough coins';
    case 'wrongEquipment':
      return `Cooked in the ${SHOP[equipment].name.toLowerCase()}`;
    case 'busy':
      return 'Already cooking';
    default:
      return 'Can’t cook this now';
  }
}
