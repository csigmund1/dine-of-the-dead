import type { BookId } from '../../../sim/books';
import { BOOK_IDS } from '../../../sim/books';
import type { ShelfBook } from '../../../sim/cookbook';
import { SECRET_BOOK_ID } from '../../../sim/secretDishes';
import {
  bookcaseImageUrl,
  coverImageUrl,
  dishImageUrl,
  PAGE_NUMBERS,
  type PageNumber,
} from '../../artUrls';
import { loadPicture, trimmed, type Art } from '../canvasArt';
import type { BookArt } from './openBook';
import type { ParcelArt } from './parcelArt';
import { secretCoverArt, secretSpineArt, spineArt } from './spineArt';

/** Every picture the bookcase is drawn with. */
export interface BookcaseArt extends BookArt, ParcelArt {
  /** The bookcase, whole and small, to be cut up. */
  bookcase: Art;
  stand: Art;
  covers: Readonly<Record<ShelfBook['id'], Art>>;
  spines: Readonly<Record<ShelfBook['id'], Art>>;
}

/** Loads them all; `onDish` is told when a dish's picture has come, which is only fetched when asked for. */
export async function loadBookcaseArt(onDish: () => void): Promise<BookcaseArt> {
  const load = (name: Parameters<typeof bookcaseImageUrl>[0]) =>
    loadPicture(bookcaseImageUrl(name));
  const [bookcase, stand, parcel, knock, unwrap, end, pages, bookCovers] = await Promise.all([
    load('case'),
    load('stand'),
    load('parcel'),
    load('parcel-knock'),
    load('parcel-unwrap'),
    load('page-end'),
    Promise.all(PAGE_NUMBERS.map(async (n) => [n, await load(`page-${n}`)] as const)),
    Promise.all(
      BOOK_IDS.map(async (id) => [id, trimmed(await loadPicture(coverImageUrl(id)))] as const),
    ),
  ]);
  const covers = Object.fromEntries(bookCovers) as Record<BookId, Art>;
  const spines = Object.fromEntries(
    bookCovers.map(([id, cover]) => [id, spineArt(id, cover)]),
  ) as Record<BookId, Art>;
  return {
    bookcase,
    stand,
    parcel,
    knock,
    unwrap,
    pages: { ...(Object.fromEntries(pages) as Record<PageNumber, Art>), end },
    covers: { ...covers, [SECRET_BOOK_ID]: secretCoverArt() },
    spines: { ...spines, [SECRET_BOOK_ID]: secretSpineArt() },
    dish: dishPictures(onDish),
  };
}

function dishPictures(onDish: () => void): (id: string) => Art | null {
  const dishes = new Map<string, Art | null>();
  return (id) => {
    const dish = dishes.get(id);
    if (dish !== undefined) return dish;
    dishes.set(id, null);
    loadPicture(dishImageUrl(id)).then(
      (loaded) => {
        dishes.set(id, loaded);
        onDish();
      },
      () => console.warn(`No picture of ${id}`),
    );
    return null;
  };
}
