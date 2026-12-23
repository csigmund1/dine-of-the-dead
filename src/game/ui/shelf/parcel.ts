import type { BookId } from '../../../sim/books';
import { isOwned, type ShelfBook } from '../../../sim/cookbook';
import type { Parcel, ShelfStatus } from './paintShelf';

/**
 * What stands in the HUD's row of books: those owned, and one on sale in its paper. The first the
 * player hasn't looked at comes before one they have.
 */
export function booksOnHud(
  shelf: readonly ShelfBook[],
  lookedAt: ReadonlySet<BookId>,
): Pick<ShelfStatus, 'books' | 'parcel'> {
  const parcels = forSale(shelf);
  const fresh = parcels.find((id) => !lookedAt.has(id));
  const book = fresh ?? parcels[0];
  const parcel: Parcel | null = book ? { book, isNew: fresh !== undefined } : null;
  return { books: shelf.filter(isOwned).map(({ id }) => id), parcel };
}

/** The books on sale (never the Necronomicuisine). */
export const forSale = (shelf: readonly ShelfBook[]): BookId[] =>
  shelf.flatMap((book) => (isOwned(book) ? [] : [book.id as BookId]));
