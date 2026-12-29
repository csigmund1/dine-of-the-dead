import { isSpecial, type Look } from '../../../sim/looks';
import { isMet, type Guest } from '../../guestBook';
import type { Side } from '../bookcase/leaves';
import { fillOn } from '../canvasArt';
import { dishPicture, drawCloche, drawDishShadow, drawPlateShadow } from '../dishPicture';
import { drawText, textWidth } from '../shelf/font';
import type { Fill, Rect } from '../shelf/pixels';
import { drawSticker } from '../shelf/wood';
import { Tags, type Touching } from '../tags';
import {
  centred,
  dashes,
  drawInkRing,
  drawLines,
  heading,
  headLine,
  paperOf,
  TEXT,
  type Kit,
} from './bookArt';
import { detailLines } from './details';
import { captionOf, NUMBER_ROOM, photoPlaces, RETURN_ROOM, startOf } from './layout';
import { drawPhoto } from './photos';
import { drawSettings, type SettingsShown, type SettingsTouch } from './settingsPage';
import type { StatPage } from './statLines';
import { drawStats } from './statsPage';
import { metWords, photosWords, type Spread, type Spreads } from './spreads';

/** What is on the scrapbook's pages: the photos, a zombie's own two pages, stats and settings. */

export interface Printed {
  guests: readonly Guest[];
  stats: readonly StatPage[];
  settings: SettingsShown;
  spreads: Spreads;
}

/** A page that lies open and can be pressed; without it a page is only drawn. */
export interface PageTouch extends Touching, SettingsTouch {
  onPhoto: (i: number) => void;
  onBack: () => void;
}

const NOT_MET = 'Has not been in yet.';

const photoId = (i: number): string => `photo-${i + 1}`;
/** Over the favorite: only a special pays more for it. */
export const favoriteWords = (look: Look): string =>
  isSpecial(look) ? 'Pays double for' : 'Favorite food';
export const cameInWords = (times: number): string => (times === 1 ? 'once' : `${times} times`);

export function drawPage(
  context: CanvasRenderingContext2D,
  kit: Kit,
  printed: Printed,
  spread: Spread,
  side: Side,
  page: Rect,
  touch: PageTouch | null = null,
): void {
  const fill = fillOn(context);
  context.drawImage(paperOf(kit, spread, side), page.x, page.y);
  if (kit.layout.single && side === 'left') return; // off the screen
  switch (spread.kind) {
    case 'photos':
      return drawPhotos(context, fill, kit, printed, spread.n, side, page, touch);
    case 'guest': {
      const guest = printed.guests[spread.i];
      return guest && drawGuest(context, fill, kit, printed, guest, spread.i, side, page, touch);
    }
    case 'stats':
      return drawStats(fill, kit, printed.stats, side, page);
    case 'settings':
      return drawSettings(fill, kit, printed.settings, side, page, touch);
  }
}

function drawPhotos(
  context: CanvasRenderingContext2D,
  fill: Fill,
  kit: Kit,
  { guests, spreads }: Printed,
  n: number,
  side: Side,
  page: Rect,
  touch: PageTouch | null,
): void {
  const met = metWords(guests);
  if (kit.layout.single) {
    drawText(fill, 'Zombies', page.x + 8, page.y + 8, TEXT.soft);
    drawText(fill, met, page.x + page.w - 8 - textWidth(met), page.y + 8, TEXT.soft);
    headLine(fill, page);
  } else heading(fill, page, side === 'left' ? 'Zombies' : met);

  for (const { i, cell, card } of photoPlaces(kit.layout, guests.length, n, side, page)) {
    const guest = guests[i];
    if (!guest) continue;
    const id = photoId(i);
    const raised = touch?.touched.hovered === id;
    const color = isMet(guest) ? TEXT.ink : TEXT.line;
    const top = card.y - (raised ? 1 : 0);
    drawPhoto(context, fill, kit, guest, i, 'small', card, NUMBER_ROOM, raised);
    const number = top + card.h - NUMBER_ROOM + 3;
    centred(fill, String(i + 1), card.x + card.w / 2, number, color, true);
    const name = isMet(guest) ? captionOf(guest.name, cell) : '???';
    const start = startOf(textWidth(name), cell.x + cell.w / 2, page);
    drawText(fill, name, start, cell.y + cell.h - 11, color);
    if (guest.isNew) drawSticker(fill, card.x + card.w - 8, top - 3);
    if (!touch) continue;
    if (touch.touched.focused === id) drawInkRing(fill, { ...card, y: top });
    const spoken = `${isMet(guest) ? guest.name : 'not met yet'}${guest.isNew ? ', new' : ''}`;
    touch.tags.press(
      { id, name: `Number ${i + 1}, ${spoken}`, onPress: () => touch.onPhoto(i) },
      cell,
    );
  }
  if (side === 'right')
    centred(fill, photosWords(n, spreads), page.x + page.w / 2, page.y + page.h - 11, TEXT.soft);
}

function drawGuest(
  context: CanvasRenderingContext2D,
  fill: Fill,
  kit: Kit,
  { guests }: Printed,
  guest: Guest,
  i: number,
  side: Side,
  page: Rect,
  touch: PageTouch | null,
): void {
  const { single, photo } = kit.layout;
  const met = isMet(guest);
  if (single || side === 'left') {
    const title = met ? guest.name : '???';
    const start = startOf(textWidth(title, true), page.x + page.w / 2, page, RETURN_ROOM);
    drawText(fill, title, start, page.y + 8, TEXT.name, { bold: true });
    headLine(fill, page);
    drawReturnTag(fill, page, touch);
    const middle = page.x + page.w / 2;
    const card = { x: Math.round(middle - 66), y: page.y + 28, w: 132, h: photo.h };
    drawPhoto(context, fill, kit, guest, i, 'large', card, photo.foot);
    if (photo.foot > 20)
      centred(fill, String(i + 1), middle, card.y + card.h - 18, met ? TEXT.ink : TEXT.line, true);
    if (!single) return;
  } else heading(fill, page, `No. ${i + 1} of ${guests.length}`);

  const { dish } = guest;
  const dishName = dish.known ? dish.name : '???';
  const at = detailLines(kit.layout, page, met ? guest.about : NOT_MET, dishName);
  drawLines(fill, at.about.lines, at.left, at.about.y, TEXT.ink);
  if (!met) return;
  for (const y of at.rules) dashes(fill, at.left, at.left + at.width, y);
  drawText(fill, favoriteWords(guest.id), at.left, at.favorite, TEXT.soft);
  drawFavorite(context, fill, kit, dish, at.left, at.dishTop);
  const dishColor = dish.known ? TEXT.ink : TEXT.line;
  drawLines(fill, at.dish, at.beside, at.dishTop + 16, dishColor, { bold: true });
  drawText(fill, 'Came in', at.left, at.cameIn, TEXT.soft);
  drawText(fill, cameInWords(guest.times), at.beside, at.cameIn, TEXT.ink, { bold: true });
}

/** Its picture over a shadow as in the cookbook, or its shape; a secret dish is under a cover. */
function drawFavorite(
  context: CanvasRenderingContext2D,
  fill: Fill,
  { pictures, keep }: Kit,
  { id, known }: Guest['dish'],
  x: number,
  y: number,
): void {
  const small = pictures.dishes[id];
  if (!small) {
    if (known) drawPlateShadow(fill, x + 23, y + 40, 17);
    return drawCloche(fill, x, y, known);
  }
  const art = keep(`dish ${id} ${known}`, () => dishPicture(small, known));
  if (known) drawDishShadow(fill, art, x - 1, y + 43, 0);
  context.drawImage(art, x - 1, y);
}

const RETURN = 'back';
/** An arrow that curves back: x, y, width and height of its strokes. */
const RETURN_ARROW = [
  [0, 3, 9, 1],
  [1, 2, 1, 3],
  [2, 1, 1, 5],
  [9, 4, 1, 3],
  [4, 7, 5, 1],
] as const;

/** The paper tag that goes back to the photos. */
function drawReturnTag(fill: Fill, page: Rect, touch: PageTouch | null): void {
  const [x, y] = [page.x + 20, page.y + 4];
  const tags = touch?.tags ?? new Tags(fill, null);
  const onPress = () => touch?.onBack();
  tags.text({ id: RETURN, name: 'Back to the photos', text: '    ', onPress }, x, y, 6);
  const { pressed, hovered } = touch?.touched ?? {};
  const moved = pressed === RETURN ? 1 : hovered === RETURN ? -1 : 0;
  for (const [dx, dy, w, h] of RETURN_ARROW)
    fill(Math.round(x) - 5 + dx, y + 2 + moved + dy, w, h, TEXT.ink);
}
