import { drawText, textWidth, COIN } from '../shelf/font';
import { GOLD, INK, PAPER, type Fill, type Rect } from '../shelf/pixels';
import { drawFocus } from '../shelf/wood';
import { formatCoins } from '../../format';
import {
  BLUEPRINT,
  feltBoard,
  floorPlan,
  halfOf,
  PART_COLORS,
  RED,
  showRoom,
  staffCard,
  type StaffPlace,
} from './boards';
import {
  buyName,
  goodsOf,
  hasPrice,
  KIND_PAGES,
  PART_KINDS,
  PART_NAMES,
  PARTS,
  pickName,
  priceText,
  verbOf,
  workerGood,
  type Good,
  type Part,
} from './goods';
import { cardsOf, isPart, pageNames, pagesOf, sheetRect, slipHeight, tabHeight } from './layout';
import { drawPaper } from './materials';
import type { ShopScene } from './scene';
import { drawSpeech } from './speech';
import { STAMP_MS, type ShopMotion } from './shopMotion';

/** What lies open over the counter: the catalogue, the plan of the floor, the staff board. */

export function drawSheet(scene: ShopScene): void {
  const sheet = scene.motion.drawnSheet;
  if (!sheet) return;
  const rect = sheetRect(scene.layout, sheet);
  if (isPart(sheet)) {
    drawTabs(scene, rect, sheet);
    drawCatalogue(scene, rect, sheet);
  } else if (sheet === 'floor') drawPlan(scene, rect);
  else drawStaff(scene, rect);
}

const sayCoins = ({ motion }: ShopScene): string => COIN + formatCoins(Math.round(motion.coins));
const buyText = (good: Good): string => `${verbOf(good)} ${COIN}${formatCoins(good.price)}`;
/** How much room its Buy tag takes. */
const buyWidth = (good: Good): number => textWidth(buyText(good), true) + 24;

function addBuy({ tags, status, press }: ShopScene, good: Good, x: number, y: number): void {
  tags.text(
    {
      id: `buy-${good.id}`,
      name: buyName(good, status.coins),
      text: buyText(good),
      bold: true,
      disabled: good.result !== 'ok',
      onTop: true,
      onPress: () => press.onBuy(good.id),
    },
    x,
    y,
    6,
  );
}
function addBack({ tags, press }: ShopScene, x: number, y: number): void {
  const onPress = press.onBack;
  tags.text({ id: 'back', name: 'Back to the counter', text: 'Back', onPress }, x, y);
}

/** A red rubber stamp that has just come down on a scrap of paper. */
function drawStamp(
  fill: Fill,
  { sold }: ShopMotion,
  x: number,
  y: number,
  scrap: { w: number; h: number },
  word = 'SOLD',
): void {
  if (!sold) return;
  const { w: scrapW, h: scrapH } = scrap;
  fill(x - scrapW / 2, y - Math.round((scrapH - 15) / 2), scrapW, scrapH, PAPER);
  const big = Math.round(Math.max(0, 1 - sold.ms / (STAMP_MS / 5)) * 5);
  const [w, h] = [textWidth(word, true) + 10 + 2 * big, 15 + 2 * big];
  const [left, top] = [Math.round(x - w / 2), y - big];
  fill(left, top, w, 2, RED);
  fill(left, top + h - 2, w, 2, RED);
  fill(left, top, 2, h, RED);
  fill(left + w - 2, top, 2, h, RED);
  drawText(fill, word, left + 5 + big, top + 4 + big, RED, { bold: true });
}

// --- The catalogue ---

/** The tabs that stick out of the top; the open one is part of the page. */
function drawTabs(scene: ShopScene, sheet: Rect, open: Part): void {
  const { fill, tags, touched, layout, press } = scene;
  const h = tabHeight(layout);
  const w = Math.min(58, Math.floor((sheet.w - 8) / PARTS.length) - 3);
  const top = sheet.y - h;
  fill(sheet.x - 1, sheet.y - 1, sheet.w + 2, 1, INK);
  PARTS.forEach((part, i) => {
    const isOpen = part === open;
    const [x, y] = [sheet.x + 6 + i * (w + 3), top + (isOpen ? 0 : 1)];
    const [dark, middle, light] = PART_COLORS[part];
    const [id, name] = [`part-${part}`, PART_NAMES[part]];
    fill(x - 1, y - 1, w + 2, h + 1, INK);
    fill(x, y, w, h, middle);
    fill(x, y, w, 1, light);
    fill(x + w - 1, y, 1, h, dark);
    if (isOpen) fill(x + 2, y + 2, w - 4, h - 4, PAPER);
    const textX = x + Math.round(w / 2) - halfOf(name, true);
    const look = isOpen ? { bold: true } : { bold: true, outline: dark };
    drawText(fill, name, textX, y + (h >> 1) - 3, isOpen ? dark : PAPER, look);
    const onPress = () => press.onOpen(part);
    const spoken = isOpen ? `${name}, open` : name;
    tags.press({ id, name: spoken, onPress }, { x: x - 1, y: top, w: w + 2, h });
    if (touched?.focused === id) drawFocus(fill, { x, y, w, h: h - 1 });
  });
}

/** Two pages: what there is, and the picked thing standing in a diner with its words and price. */
function drawCatalogue(scene: ShopScene, sheet: Rect, part: Part): void {
  const { fill, layout, status, kind } = scene;
  const goods = goodsOf(status, kind);
  const { half, listH, cells, room } = pagesOf(sheet, goods.length, layout.upright);
  const tallest = Math.max(...goods.map((good) => pictureOf(scene, good).height));
  const lines = cells.every(({ h }) => h - LABEL[2] >= tallest) ? 2 : 1;
  drawPaper(fill, sheet);
  drawPageNames(scene, sheet, part);
  goods.forEach((good, i) => {
    const cell = cells[i];
    if (cell) drawGood(scene, good, cell, lines);
  });
  if (layout.upright) {
    for (let i = 6; i < sheet.w - 6; i += 5) fill(sheet.x + i, sheet.y + listH, 3, 1, '#888373');
  } else {
    const fold = sheet.x + half;
    fill(fold - 1, sheet.y, 1, sheet.h, '#a7a5a3');
    fill(fold - 4, sheet.y, 3, sheet.h, '#d3c1ad');
    fill(fold, sheet.y, 1, sheet.h, '#f3f6ef');
  }
  const good = scene.picked ?? goods[0];
  if (good) drawPicked(scene, good, sheet, room);
}

const isLocked = ({ result }: Good): boolean => result === 'needsLevel';
const pictureOf = ({ pictures }: ShopScene, { piece }: Good) =>
  piece ? pictures.items[piece.set][piece.kind] : pictures.worker;

/** The part's pages by name: a tag to turn to each, and the open one written on the page itself. */
function drawPageNames(scene: ShopScene, sheet: Rect, part: Part): void {
  const { fill, tags, touched, press, kind: open } = scene;
  for (const { kind, middle, rect } of pageNames(sheet, PART_KINDS[part])) {
    const [id, name] = [`kind-${kind}`, KIND_PAGES[kind]];
    const onPress = () => press.onKind(kind);
    if (kind !== open) {
      tags.text({ id, name, text: name, bold: true, onTop: true, onPress }, middle, rect.y, 2);
      continue;
    }
    drawText(fill, name, middle - halfOf(name, true), rect.y + 2, RED, { bold: true });
    fill(rect.x + 3, rect.y + 11, rect.w - 6, 1, '#d8504a');
    tags.press({ id, name: `${name}, open`, onTop: true, onPress }, { ...rect, h: 19 });
    if (touched?.focused === id) drawFocus(fill, rect);
  }
}

/** The room for one or two lines under a picture. */
const LABEL = { 1: 13, 2: 22 } as const;

/**
 * One thing: its picture, its name and price, and a ring in red pencil when it is picked. With one
 * line there is no room for the price, which is on the other page too.
 */
function drawGood(
  scene: ShopScene,
  good: Good,
  cell: Rect & { middle: number },
  lines: keyof typeof LABEL,
): void {
  const { context, fill, tags, touched, motion, status, picked, press } = scene;
  const [x, foot] = [cell.middle, cell.y + cell.h - LABEL[lines]];
  const art = pictureOf(scene, good);
  if (isLocked(good)) context.globalAlpha = 0.4;
  context.drawImage(art, x - Math.round(art.width / 2), foot - art.height);
  context.globalAlpha = 1;
  const ink = good.result === 'ok' ? '#2a1f33' : '#888373';
  [good.title, priceText(good)]
    .slice(0, lines)
    .forEach((text, i) => drawText(fill, text, x - halfOf(text), foot + 2 + i * 9, ink));
  if (picked?.id === good.id) drawRing(fill, x, foot - 23, Math.min(34, cell.w / 2 - 1), 26);
  if (motion.sold?.id === good.id) drawStamp(fill, motion, x, foot - 30, { w: 40, h: 19 });
  const id = `good-${good.id}`;
  const onPress = () => press.onPick(good.id);
  tags.press({ id, name: pickName(good, status.coins), onPress }, cell);
  if (touched?.focused === id)
    drawFocus(fill, { x: cell.x + 2, y: cell.y + 2, w: cell.w - 4, h: cell.h - 4 });
}

function drawRing(fill: Fill, x: number, y: number, w: number, h: number): void {
  for (let a = -0.3; a < 6.35; a += 0.02) {
    const wobble = 1 + 0.04 * Math.sin(a * 2 + 1) - (a > 6 ? 0.06 : 0);
    const [dx, dy] = [Math.cos(a) * w * wobble, Math.sin(a) * h * wobble];
    fill(Math.round(x + dx), Math.round(y + dy), a > 1 && a < 4 ? 2 : 1, 1, '#d8504a');
  }
}

function drawPicked(scene: ShopScene, good: Good, sheet: Rect, room: Rect): void {
  const { context, fill, layout, motion, keep } = scene;
  const { upright } = layout;
  context.drawImage(
    keep('show room', () => showRoom(room.w, room.h)),
    room.x,
    room.y,
  );
  const art = pictureOf(scene, good);
  const [x, foot] = [Math.round(room.x + room.w / 2), room.y + room.h - 10];
  const alpha = isLocked(good) ? 0.55 : 1;
  context.globalAlpha = alpha * 0.5;
  for (let j = -3; j <= 3; j++) {
    const half = Math.round(Math.round(art.width * 0.45) * Math.sqrt(1 - (j / 4) ** 2));
    fill(x - half + 2, foot - 7 + j, 2 * half, 1, INK);
  }
  context.globalAlpha = alpha;
  context.drawImage(art, x - Math.round(art.width / 2), foot - art.height);
  context.globalAlpha = 1;

  // Its words stand under the room, or beside it on an upright phone.
  const left = upright ? room.x + room.w + 6 : room.x;
  const top = upright ? room.y : room.y + room.h + 6;
  const w = upright ? sheet.x + sheet.w - 6 - left : room.w;
  drawText(fill, good.title, left, top, '#5c1420', { bold: true });
  const have = upright ? { x: left, y: top + 11 } : { x: left + w - textWidth(good.have), y: top };
  drawText(fill, good.have, have.x, have.y, '#66543c');
  drawSpeech(fill, motion, left, top + (upright ? 24 : 12), w, '#2a1f33');

  const tagY = sheet.y + sheet.h - 20;
  const buyX = upright ? sheet.x + sheet.w / 2 : room.x + buyWidth(good) / 2 - 7;
  if (hasPrice(good)) addBuy(scene, good, buyX, tagY);
  addBack(scene, sheet.x + sheet.w - 26, tagY);
  const coins = sayCoins(scene);
  const coinsX = upright ? sheet.x + 8 : sheet.x + sheet.w - 48 - textWidth(coins, true);
  drawText(fill, coins, coinsX, tagY + 3, '#5c1420', { bold: true });
}

// --- The plan and the staff board, with an order slip at the foot ---

interface SlipLook {
  title: string;
  text: string;
  soft: string;
  line: string;
}
const ON_PAPER: SlipLook = {
  title: '#5c1420',
  text: '#2a1f33',
  soft: '#66543c',
  line: '#888373',
};
const ON_BLUE: SlipLook = { title: GOLD, text: PAPER, soft: '#abbecf', line: '#abbecf' };

function drawSlip(scene: ShopScene, good: Good, sheet: Rect, look: SlipLook): void {
  const { fill, layout, motion } = scene;
  const { upright } = layout;
  const [right, bottom] = [sheet.x + sheet.w, sheet.y + sheet.h];
  const top = bottom - slipHeight(upright);
  for (let i = 6; i < sheet.w - 6; i += 5) fill(sheet.x + i, top, 3, 1, look.line);
  const x = sheet.x + 8;
  drawText(fill, good.name, x, top + 5, look.title, { bold: true });
  const haveX = x + 8 + textWidth(good.name, true);
  drawText(fill, good.have, haveX, top + 5, look.soft);
  const buyW = hasPrice(good) ? buyWidth(good) + 2 : 0;
  const w = upright ? sheet.w - 16 : sheet.w - 72 - buyW;
  drawSpeech(fill, motion, x, top + 16, w, look.text);
  const tagY = bottom - (upright ? 20 : 27);
  const buyX = upright ? sheet.x + sheet.w / 2 : right - 56 - buyW / 2;
  if (hasPrice(good)) addBuy(scene, good, buyX, tagY);
  addBack(scene, right - 28, tagY);
  const coins = sayCoins(scene);
  if (upright) drawText(fill, coins, x, tagY + 3, look.title, { bold: true });
  else drawText(fill, coins, right - 28 - halfOf(coins), top + 27, look.title);
}

function drawPlan(scene: ShopScene, sheet: Rect): void {
  const { context, fill, layout, status, motion, picked, keep } = scene;
  const { x, y, w, h } = sheet;
  drawPaper(fill, sheet, BLUEPRINT.paper);
  fill(x, y, w, h, BLUEPRINT.paper);
  const slip = y + h - slipHeight(layout.upright);
  for (let i = 8; i < w; i += 8) fill(x + i, y, 1, slip - y, BLUEPRINT.line);
  for (let j = 8; j < slip - y; j += 8) fill(x, y + j, w, 1, BLUEPRINT.line);

  const { expansion, floorSize, furniture } = status;
  const size = expansion?.size ?? floorSize;
  const room = slip - y - 40;
  const half = Math.max(4, 2 * Math.floor(Math.min((w - 30) / (2 * size), room / size) / 2));
  const key = `plan ${size} ${expansion !== null} ${JSON.stringify(furniture)}`;
  const plan = keep(key, () => floorPlan(size, half, furniture, expansion !== null));
  const middle = Math.round(x + w / 2);
  const look = { bold: true, outline: BLUEPRINT.paper };
  drawText(fill, 'Plan of your diner', x + 8, y + 7, PAPER, look);
  const sizes = [...new Set([floorSize, size])].map((n) => `${n}×${n}`).join(' to ');
  drawText(fill, sizes, x + w - 8 - textWidth(sizes, true), y + 7, GOLD, look);
  const top = Math.round(y + 24 + (room + 10 - plan.height) / 2);
  context.drawImage(plan, Math.round(middle - plan.width / 2), top);
  if (picked) drawSlip(scene, picked, sheet, ON_BLUE);
  if (motion.sold?.id === 'floor')
    drawStamp(fill, motion, middle, y + Math.round((slip - y) / 2), { w: 48, h: 23 });
}

function drawStaff(scene: ShopScene, sheet: Rect): void {
  const { context, fill, layout, status, motion, picked, pictures, keep } = scene;
  const { workers, maxWorkers } = status;
  drawPaper(fill, sheet);
  const area = { ...sheet, h: sheet.h - slipHeight(layout.upright) };
  const { worker, art } = pictures;
  const board = keep('felt', () =>
    feltBoard({ frame: art['staff-board'], felt: art.felt }, area.w, area.h),
  );
  context.drawImage(board, area.x, area.y);
  const middle = Math.round(area.x + area.w / 2);
  const look = { bold: true, outline: INK };
  drawText(fill, 'Staff', middle - halfOf('Staff', true), area.y + 9, GOLD, look);
  const { w, h, places } = cardsOf(area, maxWorkers, layout.upright);
  places.forEach(({ x, y }, i) => {
    const place: StaffPlace = i < workers ? 'hired' : i === workers ? 'next' : 'free';
    const card = keep(`card ${place}`, () => staffCard(worker, w, h, place));
    context.drawImage(card, x - w / 2, y);
    if (place === 'free') return;
    const next = place === 'next';
    const text = next ? priceText(workerGood(status)) : 'Yours';
    const ink = next ? RED : '#66543c';
    drawText(fill, text, x - halfOf(text, next), y + h - 13, ink, { bold: next });
    if (motion.sold?.id === 'worker' && i === workers - 1)
      drawStamp(fill, motion, x, y + 32, { w: 48, h: 19 }, 'HIRED');
  });
  if (picked) drawSlip(scene, picked, sheet, ON_PAPER);
}
