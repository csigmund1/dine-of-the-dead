import { BOOKS } from '../../../sim/books';
import { SHOP } from '../../../sim/catalog';
import { isOwned, type ShelfBook } from '../../../sim/cookbook';
import type { StationKind } from '../../../sim/items';
import { SECRET_BOOK, SECRET_BOOK_ID, SECRET_DISH_IDS } from '../../../sim/secretDishes';

/** What the bookcase says about its books. */

/** The title on the crown; `station` is the stove or oven the player tapped, if they did. */
export const titleText = (station: StationKind | null): string =>
  station ? `Cook on this ${SHOP[station].name.toLowerCase()}` : 'Choose a cookbook';

export const bookName = (id: ShelfBook['id']): string =>
  id === SECRET_BOOK_ID ? SECRET_BOOK.name : BOOKS[id].name;

/** A parcel doesn't say which book it is. */
export const spokenName = (book: ShelfBook): string =>
  isOwned(book) ? bookName(book.id) : 'the parcel';

export const progress = ({ id, learned }: ShelfBook, dishes: number): string =>
  `${learned} of ${dishes} ${id === SECRET_BOOK_ID ? 'found' : 'learned'}`;

/** Dishes learned in all the cookbooks; the secret ones are found, not learned. */
export const learnedIn = (shelf: readonly ShelfBook[]): number =>
  shelf.reduce((sum, { id, learned }) => sum + (id === SECRET_BOOK_ID ? 0 : learned), 0);

/** The two things said about the book on the stand. */
export function aboutBook(book: ShelfBook): [string, string] {
  if (book.id === SECRET_BOOK_ID) return ['Secret dishes', progress(book, SECRET_DISH_IDS.length)];
  const { theme, recipes } = BOOKS[book.id];
  if (isOwned(book)) return [theme, progress(book, recipes.length)];
  return [
    'A new cookbook',
    book.result === 'ok' ? `${recipes.length} dishes` : 'Not enough coins yet',
  ];
}
