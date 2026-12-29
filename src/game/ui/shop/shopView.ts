import { COIN } from '../shelf/font';
import { reducedMotion } from '../../preferences';
import './shop.css';
import { FURNITURE_SETS, STARTING_SET, type FurnitureSet, type ItemKind } from '../../../sim/items';
import { SHOP_KINDS } from '../../../sim/catalog';
import { hudImageUrl, SHOP_IMAGES, shopImageUrl } from '../../artUrls';
import { formatCoins } from '../../format';
import { FURNITURE_SPRITE, shopFrame } from '../../furnitureArt';
import { fillOn, loadPicture, loadPictures, type Art, wiped } from '../canvasArt';
import { el } from '../dom';
import { clamp, easeOut } from '../easing';
import { HitLayer } from '../hitLayer';
import { INK } from '../shelf/pixels';
import { loadFrames } from '../spritePictures';
import { Tags, type Touched } from '../tags';
import {
  boardAdvice,
  floorOnSale,
  goodOf,
  goodsOf,
  MERCHANT,
  PART_KINDS,
  partOf,
  pieceId,
  pitch,
  priceText,
  soldWords,
} from './goods';
import type { GoodId, Part, Piece, ShopStatus } from './goods';
import { drawCounter } from './counterScene';
import { doorLeaf, doorsFading, drawDoors } from './doors';
import { isPart, pagesOf, sheetRect, shopLayout, type ShopLayout } from './layout';
import type { ShopPictures, ShopPresses, ShopScene } from './scene';
import { drawSheet } from './sheets';
import { ShopMotion, type Sheet } from './shopMotion';

export interface ShopActions {
  /** Each pays at once, and says whether it could. */
  onBuyItem: (piece: Piece) => boolean;
  onExpand: () => boolean;
  onHire: () => boolean;
  /** The shop has given the diner back after one of those. */
  onBought: (id: GoodId) => void;
}

/** Whether an item can be bought depends on who stands where, so it is asked again this often. */
const ASK_AGAIN_MS = 250;
const ARROWS: Record<string, (columns: number) => number> = {
  ArrowLeft: () => -1,
  ArrowRight: () => 1,
  ArrowUp: (columns) => -columns,
  ArrowDown: (columns) => columns,
};
const CORNER = { x: 0, y: 0 };
const NOTHING: Touched = { hovered: null, pressed: null, focused: null };

/**
 * The shop: you walk in through its doors, and a zombie stands behind the counter with a catalogue,
 * the plan of a bigger floor and a staff board. Buying closes it, so what was bought can be put in
 * its place. Everything is drawn on one canvas that fills the window, with real buttons over what
 * can be pressed (hitLayer.ts). It holds no rules: it shows a ShopStatus and reports presses.
 */
export class ShopView {
  private readonly canvas = el('canvas', {
    className: 'shop-canvas window-canvas',
    'aria-hidden': 'true',
  });
  private readonly dialog = el('div', {
    className: 'shop window-picture on-picture',
    role: 'dialog',
    'aria-label': 'Shop',
    tabindex: '-1',
  });
  private readonly words = el('p', { className: 'visually-hidden', 'aria-live': 'polite' });
  private readonly hits: HitLayer;
  private readonly motion = new ShopMotion();
  private pictures: ShopPictures | null = null;
  private layout: ShopLayout | null = null;
  /** The window's size the layout and the kept pictures are for. */
  private window = '';
  private readonly kept = new Map<string, Art>();
  private status: ShopStatus | null = null;
  private askedMs = -Infinity;
  private picked: GoodId | null = null;
  /** What the merchant says about it instead of what it is for: why it is on his board. */
  private advice: string | undefined;
  private lastPart: Part = 'kitchen';
  /** The page each part was last open at, and the one that is open or was last. */
  private readonly lastKinds: Partial<Record<Part, ItemKind>> = {};
  private kind: ItemKind = 'stove';
  /** The style picked last: the next page opens at it too. Not saved. */
  private set: FurnitureSet = STARTING_SET;
  /** The floor size whose bigger one the player has looked at. Not saved: New again next time. */
  private lookedAt = 0;
  private sales = 0;
  private lastMs = 0;
  /** What it was last drawn from, to draw it again only when that has changed. */
  private drawn = '';
  private returnFocus: HTMLElement | null = null;

  constructor(
    private readonly parent: HTMLElement,
    private readonly actions: ShopActions,
  ) {
    this.dialog.append(this.words);
    this.hits = new HitLayer(this.dialog);
    this.dialog.addEventListener('pointerdown', () => this.motion.hurry());
    window.addEventListener('keydown', this.onKey);
    void this.load();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.canvas.remove();
    this.dialog.remove();
  }

  private async load(): Promise<void> {
    const looks = FURNITURE_SETS.map(async (set) => {
      const items = await loadFrames(FURNITURE_SPRITE, SHOP_KINDS, (kind) => shopFrame(kind, set));
      return [set, items] as const;
    });
    const [art, coins, items, { worker }] = await Promise.all([
      loadPictures(SHOP_IMAGES, shopImageUrl),
      loadPicture(hudImageUrl('coins')),
      Promise.all(looks),
      loadFrames('worker', ['worker'], () => 'idle-se-0'),
    ]);
    this.pictures = {
      art,
      coins,
      worker,
      items: Object.fromEntries(items) as ShopPictures['items'],
    };
  }

  show(): void {
    if (this.motion.isOpen) return;
    this.motion.show(this.status?.coins ?? 0);
    this.askedMs = -Infinity;
    this.picked = null;
    this.returnFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.parent.append(this.canvas, this.dialog);
    this.dialog.focus({ preventScroll: true });
  }

  /** Gives the game back at once, while the shop is still sliding away. */
  close(): void {
    const { motion } = this;
    if (!motion.isOpen) return;
    const bought = motion.sold?.id;
    motion.close();
    if (this.dialog.contains(document.activeElement)) this.returnFocus?.focus();
    this.dialog.remove();
    if (bought) this.actions.onBought(bought);
  }

  /** Moves and draws it; called every frame. `read` looks the shop's status up. */
  update(coins: number, read: () => ShopStatus, nowMs: number): void {
    const ms = clamp(nowMs - this.lastMs, 0, 50);
    this.lastMs = nowMs;
    const { motion, pictures } = this;
    if (!pictures || (!motion.isOpen && motion.shown <= 0)) {
      motion.ms += ms;
      return;
    }
    if (!this.status || nowMs - this.askedMs >= ASK_AGAIN_MS || coins !== this.status.coins) {
      if (this.askedMs === -Infinity) motion.coins = coins;
      this.status = read();
      this.askedMs = nowMs;
      if (!motion.sold) this.keepWordsTrue(this.status);
    }
    motion.step(ms, coins, reducedMotion());
    if (motion.isDoneSelling && motion.isOpen) this.close();
    if (!motion.isOpen && motion.shown <= 0) {
      this.canvas.remove();
      motion.sold = null;
      this.drawn = '';
      return;
    }
    this.draw(pictures, this.fitted(), this.status);
  }

  private fitted(): ShopLayout {
    const { innerWidth, innerHeight } = window;
    const size = `${innerWidth} ${innerHeight}`;
    if (this.layout && size === this.window) return this.layout;
    this.window = size;
    this.kept.clear();
    this.layout = shopLayout(innerWidth, innerHeight);
    return this.layout;
  }

  // --- What the player does ---

  private readonly press: ShopPresses = {
    onClose: () => this.close(),
    onOpen: (sheet) => this.open(sheet),
    onCatalogue: () => this.open(this.lastPart),
    onBoard: () => {
      if (!this.status) return;
      const { board } = this.status;
      const part = partOf(board.kind);
      this.lastKinds[part] = board.kind;
      this.open(part);
      this.pick(pieceId({ kind: board.kind, set: this.set }), boardAdvice(board));
    },
    onBack: () => this.back(),
    onPick: (id) => this.pick(id),
    onKind: (kind) => this.turnTo(kind),
    onBuy: (id) => this.buy(id),
  };

  private open(sheet: Sheet): void {
    const { status, motion } = this;
    if (!status || !motion.ready) return;
    motion.open(sheet);
    if (sheet === 'floor' && floorOnSale(status)) this.lookedAt = status.floorSize;
    if (!isPart(sheet)) return this.pick(sheet);
    this.lastPart = sheet;
    const kinds = PART_KINDS[sheet];
    const onSale = kinds.find((kind) =>
      status.items.some((item) => item.kind === kind && item.result !== 'needsLevel'),
    );
    const kind = this.lastKinds[sheet] ?? onSale ?? kinds[0];
    if (kind) this.turnTo(kind);
  }

  /** Opens the catalogue at a kind of item, with the style picked last. */
  private turnTo(kind: ItemKind): void {
    if (!this.motion.ready) return;
    this.kind = kind;
    this.lastKinds[partOf(kind)] = kind;
    this.pick(pieceId({ kind, set: this.set }));
  }

  private pick(id: GoodId, advice?: string): void {
    if (!this.status || !this.motion.ready) return;
    const good = goodOf(this.status, id);
    this.picked = id;
    this.advice = advice;
    if (good.piece) this.set = good.piece.set;
    this.motion.say(pitch(good, this.status.coins, advice));
  }
  /** What he says about the picked thing goes on being true as coins come in. */
  private keepWordsTrue(status: ShopStatus): void {
    if (this.picked && this.motion.drawnSheet)
      this.motion.reword(pitch(goodOf(status, this.picked), status.coins, this.advice));
  }

  private back(): void {
    if (!this.motion.ready) return;
    this.motion.backToCounter();
  }

  private buy(id: GoodId): void {
    const { motion, actions, status } = this;
    if (!motion.sheetReady || !status) return;
    const { piece } = goodOf(status, id);
    this.askedMs = 0; // whatever comes of it, look again
    let paid: boolean;
    if (piece) paid = actions.onBuyItem(piece);
    else paid = id === 'floor' ? actions.onExpand() : actions.onHire();
    if (!paid) return;
    motion.sell(id);
    motion.say(soldWords(this.sales++));
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    const { motion, picked } = this;
    if (!motion.isOpen || event.defaultPrevented) return;
    const { key } = event;
    const arrow = ARROWS[key];
    if (key === 'Escape') {
      if (motion.sheet && !motion.sold) this.back();
      else this.close();
    } else if (arrow) this.pickAlong(arrow);
    else if (key === 'Enter' && document.activeElement === this.dialog && picked) this.buyPicked();
    else return;
    event.preventDefault();
  };

  private buyPicked(): void {
    const { status, picked } = this;
    if (status && picked && goodOf(status, picked).result === 'ok') this.buy(picked);
  }

  /** The arrow keys go from one thing in the catalogue to the next. */
  private pickAlong(step: (columns: number) => number): void {
    const { status, motion, layout } = this;
    const { sheet } = motion;
    if (!status || !layout || !motion.sheetReady || !sheet || !isPart(sheet)) return;
    const goods = goodsOf(status, this.kind);
    const { columns } = pagesOf(sheetRect(layout, sheet), goods.length, layout.upright);
    const now = goods.findIndex(({ id }) => id === this.picked);
    const next = goods[now + step(columns)];
    if (!next) return;
    this.dialog.focus({ preventScroll: true });
    this.pick(next.id);
  }

  // --- Drawing ---

  private draw(pictures: ShopPictures, layout: ShopLayout, status: ShopStatus): void {
    const { motion, picked } = this;
    const { touched } = this.hits;
    const { shown, way, sheetAt, drawnSheet, words, spoken, coins, face, sold } = motion;
    const drawn = JSON.stringify([
      [this.window, status, picked, this.kind, this.set, touched, this.lookedAt, motion.ready],
      [shown, way, sheetAt, drawnSheet, words, Math.floor(spoken), Math.round(coins), face, sold],
    ]);
    if (drawn === this.drawn) return;
    this.drawn = drawn;

    const context = wiped(this.canvas, layout);
    const { w, h } = layout.screen;
    const fill = fillOn(context);
    const canPress = shown >= 1 && motion.isOpen;
    const tags = new Tags(fill, canPress ? touched : NOTHING);
    const scene: ShopScene = {
      context,
      fill,
      tags,
      layout,
      status,
      motion,
      pictures,
      touched: canPress ? touched : null,
      press: this.press,
      picked: picked && goodOf(status, picked),
      kind: this.kind,
      set: this.set,
      floorIsNew: floorOnSale(status) && this.lookedAt !== status.floorSize,
      keep: (key, make) => this.keep(key, make),
    };
    if (shown < 1 && way === 'doors') {
      const leaf = (hasSign: boolean) => () => doorLeaf(pictures.art, Math.ceil(w / 2), h, hasSign);
      const leaves = {
        left: this.keep('door left', leaf(true)),
        right: this.keep('door', leaf(false)),
      };
      if (!doorsFading(shown)) this.drawShop(scene);
      drawDoors(context, fill, leaves, shown);
    } else {
      context.save();
      context.translate(0, Math.round((1 - easeOut(shown)) * h));
      this.drawShop(scene);
      context.restore();
    }
    this.hits.sync(canPress ? tags.hits : [], CORNER, layout);
    this.describe(status);
  }

  /** The counter, and what lies open over it. */
  private drawShop(scene: ShopScene): void {
    const { context, fill, layout, motion } = scene;
    const { screen } = layout;
    const { drawnSheet } = motion;
    const inert = { ...scene, tags: new Tags(fill, null), touched: null };
    drawCounter(drawnSheet ? inert : scene);
    if (!drawnSheet) return;
    const up = easeOut(motion.sheetAt);
    context.globalAlpha = 0.6 * up;
    fill(0, 0, screen.w, screen.h, INK);
    context.globalAlpha = 1;
    const { y } = sheetRect(layout, drawnSheet);
    context.save();
    context.translate(0, Math.round((1 - up) * (screen.h - y + 4)));
    drawSheet(motion.sheet && motion.sheetAt >= 1 ? scene : inert);
    context.restore();
  }

  private keep(key: string, make: () => Art): Art {
    const art = this.kept.get(key) ?? make();
    this.kept.set(key, art);
    return art;
  }

  /** What a screen reader finds: the coins, what lies open, and what the merchant says. */
  private describe(status: ShopStatus): void {
    const { motion, picked } = this;
    const parts = [`You have ${formatCoins(status.coins)} coins.`];
    if (picked && motion.drawnSheet) {
      const good = goodOf(status, picked);
      parts.push(`${good.name}: ${priceText(good).replace(COIN, '')}. ${good.have}.`);
    }
    parts.push(`${MERCHANT} says: ${motion.words}`);
    const words = parts.join(' ');
    if (this.words.textContent !== words) this.words.textContent = words;
  }
}
