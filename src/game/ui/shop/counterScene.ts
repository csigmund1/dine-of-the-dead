import { SHOP } from '../../../sim/catalog';
import { drawText, textWidth } from '../shelf/font';
import { GOLD, INK, type Fill } from '../shelf/pixels';
import { drawSticker, WOOD } from '../shelf/wood';
import { formatCoins } from '../../format';
import type { Art } from '../canvasArt';
import { halfOf, poster, staffBoard, tabbedCatalogue } from './boards';
import { boardHeading, pieceGood, MERCHANT, PARTS, priceText, SHOP_SIGN, staffNote } from './goods';
import type { Spot } from './layout';
import {
  drawBoard,
  drawCounterFront,
  drawHung,
  drawLamp,
  drawPaper,
  drawStanding,
  wallpaper,
} from './materials';
import type { ShopScene } from './scene';
import { drawSpeech, noteLines } from './speech';

/** The merchant behind his counter, what lies on it and what hangs on the wall. */

const FACES = { still: 'merchant', blink: 'merchant-blink', talk: 'merchant-talk' } as const;

export function drawCounter(scene: ShopScene): void {
  const { context, fill, layout, pictures, motion, keep } = scene;
  const { screen, counter, merchant } = layout;
  const { w, h } = screen;
  const light = { x: merchant.x, y: counter.back - 60 };
  context.drawImage(
    keep('wall', () => wallpaper(w, h, light)),
    0,
    0,
  );
  if (layout.lamp !== null) drawLamp(fill, merchant.x, layout.lamp);
  if (layout.sign) drawSign(fill, w);
  drawBoards(scene);

  drawCounterFront(fill, { x: 0, y: counter.front, w, h: h - counter.front });
  drawBoard(fill, { x: 0, y: counter.front, w }, counter.front - counter.back, 5);
  // He leans on the counter, so he is drawn over its far edge.
  const man = pictures.art[FACES[motion.face]];
  context.drawImage(man, merchant.x - Math.floor(man.width / 2), merchant.foot - man.height);
  if (layout.register !== null) {
    const { register } = pictures.art;
    const x = Math.round(layout.register - register.width / 2);
    drawStanding(context, register, x, counter.front - 5 - register.height);
  }
  drawThings(scene);
  drawCoins(scene);
  drawNote(scene);
  const { close } = layout;
  const onPress = scene.press.onClose;
  scene.tags.text({ id: 'close', name: 'Close', text: 'Close', onPress }, close.x, close.y);
}

function drawSign(fill: Fill, screenW: number): void {
  const w = textWidth(SHOP_SIGN, true) + 16;
  const x = Math.round((screenW - w) / 2);
  fill(x - 1, 3, w + 2, 17, INK);
  fill(x, 4, w, 15, WOOD.face);
  fill(x, 4, w, 1, WOOD.lip);
  fill(x, 18, w, 1, WOOD.dark);
  drawText(fill, SHOP_SIGN, x + 8, 8, GOLD, { bold: true });
}

function drawBoards(scene: ShopScene): void {
  const { context, fill, layout, status, pictures, set, press, keep } = scene;
  const { board: wall, staff } = layout;
  const { kind } = status.board;
  const good = pieceGood(status, { kind, set });
  const heading = boardHeading(status.board);
  const [name, price] = [SHOP[kind].name, priceText(good)];
  const art = pictures.items[set][kind];
  const news = keep(`poster ${heading} ${name} ${price} ${set}`, () =>
    poster(pictures.art.poster, wall.rect, { art, heading, name, price }),
  );
  drawHung(context, fill, news, wall.rect.x, wall.rect.y);
  addPress(scene, wall, {
    id: 'board',
    name: `${heading}: ${name}`,
    text: 'Have a look',
    onPress: press.onBoard,
  });

  const note = staffNote(status);
  const { workers, maxWorkers: most } = status;
  const people = keep(`staff ${workers} ${note}`, () => {
    const { 'staff-board': frame, felt } = pictures.art;
    return staffBoard({ frame, felt, worker: pictures.worker }, staff.rect, {
      workers,
      most,
      note,
    });
  });
  drawHung(context, fill, people, staff.rect.x, staff.rect.y);
  addPress(scene, staff, {
    id: 'staff',
    name: 'Staff',
    text: 'Staff',
    onPress: () => press.onOpen('worker'),
  });
}

function drawThings(scene: ShopScene): void {
  const { fill, layout, pictures, press, floorIsNew, keep } = scene;
  const { blueprint, catalogue } = layout;
  drawOnCounter(scene, blueprint, pictures.art.blueprint);
  addPress(scene, blueprint, {
    id: 'blueprint',
    name: `Bigger floor${floorIsNew ? ', new' : ''}`,
    text: 'Bigger floor',
    onPress: () => press.onOpen('floor'),
  });
  const { x, y, w } = blueprint.rect;
  if (floorIsNew) drawSticker(fill, x + w - 8, y - 4);

  const book = keep('catalogue', () => tabbedCatalogue(pictures.art.catalogue, PARTS));
  drawOnCounter(scene, catalogue, book);
  addPress(scene, catalogue, {
    id: 'catalogue',
    name: 'Catalogue',
    text: 'Catalogue',
    bold: true,
    onPress: press.onCatalogue,
  });
}

const drawOnCounter = ({ context }: ShopScene, { rect }: Spot, art: Art): void =>
  drawStanding(context, art, rect.x, rect.y);

/** Its tag, and the thing itself for a pointer. */
function addPress(
  { tags }: ShopScene,
  { rect, tag }: Spot,
  spec: { id: string; name: string; text: string; bold?: boolean; onPress: () => void },
): void {
  const { id, name, onPress } = spec;
  tags.text(spec, tag.x, tag.y);
  tags.press({ id: `${id}-picture`, name, extra: true, onPress }, rect);
}

function drawCoins({ context, fill, layout, pictures, motion }: ShopScene): void {
  const { x, shelf } = layout.coins;
  const { coins } = pictures;
  drawBoard(fill, { x: x - 22, y: shelf - 1, w: 44 }, 7, 3);
  drawStanding(context, coins, Math.round(x - coins.width / 2), shelf - 3 - coins.height);
  const text = formatCoins(Math.round(motion.coins));
  drawText(fill, text, x - halfOf(text, true), shelf + 5, GOLD, { bold: true, outline: INK });
}

function drawNote({ fill, layout, motion }: ShopScene): void {
  const { note } = layout;
  const { low, top, step, w } = noteLines(layout);
  drawPaper(fill, note);
  drawText(fill, MERCHANT, note.x + 6, note.y + (low ? 3 : 5), '#5c1420', { bold: true });
  if (!motion.drawnSheet) drawSpeech(fill, motion, note.x + 6, note.y + top, w, '#2a1f33', step);
}
