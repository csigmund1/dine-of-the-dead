import { BOOKS, type BookId } from '../../../sim/books';
import { isOwned, type ShelfBook } from '../../../sim/cookbook';
import { picture, type Art } from '../canvasArt';
import type { BookcaseArt } from './bookcaseArt';
import { CASE_MARGIN, casePicture, SHELF_DEPTH, shelfPicture, type CaseShape } from './casework';
import { BOOK_HEIGHT } from './layout';
import { labelArt, parcelFront, parcelSide } from './parcelArt';
import { drawPriceLabel, SPINE_WIDTH } from './spineArt';

/** How the case and each book look now: made from the art once, then kept. */
export class Looks {
  private readonly made = new Map<string, Art>();

  constructor(readonly art: BookcaseArt) {}

  /** Something drawn once and kept. */
  private keep(key: string, make: () => Art): Art {
    let art = this.made.get(key);
    if (!art) {
      if (this.made.size > 80) this.made.clear(); // a growing case is a new size in every frame
      art = make();
      this.made.set(key, art);
    }
    return art;
  }

  spineOf(book: ShelfBook): Art {
    if (isOwned(book)) return this.art.spines[book.id];
    const id = book.id as BookId;
    const affordable = book.result === 'ok';
    return this.keep(`parcel ${id} ${affordable}`, () =>
      picture(SPINE_WIDTH[id], BOOK_HEIGHT, (context, fill) => {
        context.drawImage(parcelSide(this.art.parcel, SPINE_WIDTH[id]), 0, 0);
        drawPriceLabel(fill, SPINE_WIDTH[id], BOOKS[id].price, affordable);
      }),
    );
  }

  coverOf(book: ShelfBook): Art {
    if (isOwned(book)) return this.art.covers[book.id];
    const id = book.id as BookId;
    return this.keep(`front ${id}`, () => parcelFront(this.art.parcel, this.label(id)));
  }

  label(id: BookId): Art {
    return this.keep(`label ${id}`, () => labelArt(BOOKS[id].theme));
  }

  /** A parcel's side at another size, while the case grows. */
  parcel(w: number, h: number): Art {
    return this.keep(`side ${w} ${h}`, () => parcelSide(this.art.parcel, w, h));
  }

  drawCase(context: CanvasRenderingContext2D, x: number, y: number, shape: CaseShape): void {
    const { w, h, plinth, post } = shape;
    const drawn = this.keep(`case ${w} ${h} ${plinth} ${post}`, () =>
      casePicture(this.art.bookcase, shape),
    );
    context.drawImage(drawn, x - CASE_MARGIN.x, y - CASE_MARGIN.y);
  }

  drawShelf(context: CanvasRenderingContext2D, x: number, front: number, w: number): void {
    const shelf = this.keep(`shelf ${w}`, () => shelfPicture(this.art.bookcase, w));
    context.drawImage(shelf, x, front - SHELF_DEPTH);
  }
}
