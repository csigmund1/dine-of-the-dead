import { reducedMotion } from '../../preferences';
import './shelf.css';
import type { BookId } from '../../../sim/books';
import type { BellStatus } from '../../../sim/dinnerBell';
import type { LevelProgress } from '../../../sim/levels';
import { HUD_IMAGES, hudImageUrl, type HudImage } from '../../artUrls';
import { countOf, formatCoins, formatDuration } from '../../format';
import { fillOn, loadPictures, pixelsOf } from '../canvasArt';
import { button, contextOf, el } from '../dom';
import type { QuestMark } from '../quests/status';
import { createJarRenderer, JAR_SIZE, type DrawJar } from './jar';
import {
  BUTTON_RECTS,
  COINS_RECT,
  JAR,
  jarLift,
  LEFT,
  paintLeft,
  paintOverJar,
  paintRight,
  RIGHT,
  type Parcel,
  type ShelfArt,
  type ShelfButton,
  type ShelfStatus,
  type Touch,
} from './paintShelf';
import { paintQuestShelf, QUEST_SHELF, questShelf } from './questShelf';
import { feetOf, withoutOutline, type Feet, type Fill, type Rect } from './pixels';
import { dropHeight, hopHeight } from './hop';
import { HUD_PIXEL, STAND_BACK } from './wood';

/** How quickly the brine moves to a new level of XP (per second). */
const JAR_EASE = 6;
/** The coin stack within its 24×24 picture. */
const COIN_STACK = { x: 1, y: 2, w: 21, h: 20 };

export interface ShelfActions {
  onCook: () => void;
  onShop: () => void;
  onEdit: () => void;
  onBrains: () => void;
  onBell: () => void;
  onGuests: () => void;
  onQuests: () => void;
}

/** Everything the shelves show. */
export interface ShelvesStatus extends ShelfStatus {
  level: number;
  progress: LevelProgress;
  /** Someone in the scrapbook has not been looked at yet. */
  hasNewGuest: boolean;
  /** The sticker on Digby's hat. */
  questMark: QuestMark | null;
}

interface Loaded {
  art: ShelfArt;
  jarFeet: Feet;
  drawJar: DrawJar;
}

/**
 * The HUD's shelves in the bottom corners: the hat, jar and bell on the left; books, bag, Edit sign,
 * brain and coins on the right. Each side is one canvas with a real, see-through button over
 * everything that can be pressed. The coins let taps through to the game.
 */
export class ShelfView {
  readonly root = el('div', { className: 'shelves' });
  private readonly right = canvas(RIGHT.w, RIGHT.h);
  private readonly left = canvas(LEFT.w, LEFT.h);
  private readonly jar = canvas(JAR_SIZE, JAR_SIZE);
  private readonly overJar = canvas(LEFT.w, LEFT.h);
  private readonly quests = canvas(QUEST_SHELF.w, QUEST_SHELF.h);
  /** An upright phone: the hat's shelf is under the jar's (the same width as in shelf.css). */
  private readonly narrow = window.matchMedia('(max-width: 570px)');
  private readonly coins = el('div', { role: 'img', className: 'shelf-coins' });
  private readonly buttons: Record<ShelfButton, HTMLButtonElement>;
  private readonly touch: Touch = { hovered: null, pressed: null, focused: null };
  private loaded: Loaded | null = null;
  /** What each side was last drawn from, so it is only drawn again when that changes. */
  private drawnRight = '';
  private drawnLeft = '';
  private drawnQuests = '';
  /** The fill the jar shows, on its way to the real one; null until first drawn. */
  private shownFill: number | null = null;
  private lastMs = 0;
  /** The parcel last drawn, and when it came (a while ago, if it was there from the start). */
  private parcel: BookId | null | undefined;
  private parcelCameMs = -Infinity;

  constructor(actions: ShelfActions) {
    this.buttons = {
      cook: this.shelfButton('cook', 'Cookbook', actions.onCook),
      shop: this.shelfButton('shop', 'Shop', actions.onShop),
      edit: this.shelfButton('edit', 'Edit', actions.onEdit),
      brains: this.shelfButton('brains', 'Brains', actions.onBrains),
      bell: this.shelfButton('bell', 'Ring the dinner bell', actions.onBell),
      guests: this.shelfButton('guests', 'Guests', actions.onGuests),
      quests: this.shelfButton('quests', 'Quests', actions.onQuests),
    };
    const { cook, shop, edit, brains, bell, guests, quests } = this.buttons;
    edit.title = 'Edit'; // the only one without a word on it
    edit.setAttribute('aria-pressed', 'false');
    bell.hidden = true;
    this.jar.className = 'shelf-jar';
    this.jar.setAttribute('role', 'img');
    this.jar.style.left = px(JAR.x);
    Object.assign(this.coins.style, placed(COINS_RECT));
    const left = side('left', LEFT.w, LEFT.h);
    left.append(this.left, this.jar, this.overJar, guests, bell);
    const hat = side('quests', QUEST_SHELF.w, QUEST_SHELF.h);
    hat.append(this.quests, quests);
    const right = side('right', RIGHT.w, RIGHT.h);
    right.append(this.right, this.coins, edit, shop, cook, brains);
    this.root.append(hat, left, right);
    void this.load();
  }

  /** Shows the restaurant as it is at `nowMs` (real time, which moves the brine). */
  update(status: ShelvesStatus, nowMs: number): void {
    this.describe(status);
    if (this.loaded) this.draw(this.loaded, status, nowMs);
    this.lastMs = nowMs;
  }

  /** Names for screen readers; the pictures say the rest. */
  private describe({
    coins,
    brains,
    editing,
    bell,
    level,
    progress,
    hasNewGuest,
    questMark,
  }: ShelvesStatus): void {
    setAttribute(this.coins, 'aria-label', `${formatCoins(coins)} coins`);
    setAttribute(
      this.jar,
      'aria-label',
      `Level ${level}, ${progress.earned} of ${progress.needed} XP`,
    );
    setAttribute(this.buttons.brains, 'aria-label', `Brains, ${countOf(brains, 'point')} to spend`);
    setAttribute(this.buttons.guests, 'aria-label', `Guests${hasNewGuest ? ', someone new' : ''}`);
    setAttribute(this.buttons.quests, 'aria-label', QUESTS_NAME[questMark ?? 'none']);
    setAttribute(this.buttons.edit, 'aria-pressed', String(editing));
    const node = this.buttons.bell;
    node.hidden = !bell;
    if (!bell) return;
    node.disabled = bell.state !== 'ready';
    if (node.disabled) this.letGo('bell', 'hovered', 'pressed', 'focused'); // a disabled button doesn't say when the pointer leaves
    setAttribute(node, 'aria-label', bellName(bell));
  }

  /** The player is no longer doing `keys` to a button. */
  private letGo(id: ShelfButton, ...keys: (keyof Touch)[]): void {
    for (const key of keys) if (this.touch[key] === id) this.touch[key] = null;
  }

  private draw({ art, jarFeet, drawJar }: Loaded, status: ShelvesStatus, nowMs: number): void {
    const { coins, brains, books, parcel, booksOut, editing, bell, level, progress, hasNewGuest } =
      status;
    const touch = this.touch;
    const lift = this.parcelLift(parcel, nowMs);
    const right = JSON.stringify([coins, brains, books, parcel, booksOut, lift, editing, touch]);
    if (right !== this.drawnRight) {
      paintRight(cleared(this.right), art, status, touch, lift);
      this.drawnRight = right;
    }
    // The bell's label counts whole seconds.
    const seconds = Math.ceil((bell?.leftMs ?? 0) / 1000);
    const left = JSON.stringify([bell?.state, seconds, hasNewGuest, touch]);
    if (left !== this.drawnLeft) {
      paintLeft(cleared(this.left), art, jarFeet, bell, touch);
      paintOverJar(cleared(this.overJar), hasNewGuest);
      this.jar.style.top = px(JAR.shelf - STAND_BACK - jarFeet.floor - jarLift(touch));
      this.drawnLeft = left;
    }
    this.drawQuests(art, status.questMark);
    const fill = progress.earned / progress.needed;
    const passed = Math.max(0, nowMs - this.lastMs) / 1000;
    const still = reducedMotion();
    this.shownFill ??= fill;
    this.shownFill += (fill - this.shownFill) * (still ? 1 : 1 - Math.exp(-JAR_EASE * passed));
    drawJar(this.shownFill, still ? 0 : nowMs / 1000, level);
  }

  private drawQuests(art: ShelfArt, mark: QuestMark | null): void {
    const shelf = questShelf(window.innerWidth / HUD_PIXEL, this.narrow.matches);
    const drawn = JSON.stringify([shelf, mark, this.touch]);
    if (drawn === this.drawnQuests) return;
    this.drawnQuests = drawn;
    Object.assign(this.buttons.quests.style, placed(shelf.rect));
    paintQuestShelf(cleared(this.quests), shelf, art.topHat, mark, this.touch);
  }

  /** How high the parcel is: it drops onto the shelf when it comes, then hops until looked at. */
  private parcelLift(parcel: Parcel | null, nowMs: number): number {
    if (parcel?.book !== this.parcel) {
      if (parcel && this.parcel !== undefined) this.parcelCameMs = nowMs;
      this.parcel = parcel?.book ?? null;
    }
    if (!parcel || reducedMotion()) return 0;
    const drop = dropHeight(nowMs - this.parcelCameMs);
    return drop > 0 || !parcel.isNew ? drop : hopHeight(nowMs);
  }

  private async load(): Promise<void> {
    const images = await loadPictures(HUD_IMAGES, hudImageUrl);
    const object = (name: HudImage) => withoutOutline(pixelsOf(images[name]));
    const drawJar = createJarRenderer(
      this.jar,
      images['jar-shell'],
      images['jar-eye'],
      images['jar-bone'],
    );
    drawJar(0, 0, 1); // to see what it stands on
    const jarFeet = feetOf(pixelsOf(this.jar));
    this.loaded = {
      jarFeet,
      drawJar,
      art: {
        brain: object('brain'),
        bell: object('bell'),
        bag: object('bag'),
        sign: object('sign'),
        signOn: object('sign-on'),
        topHat: object('top-hat'),
        coins: pixelsOf(images.coins, COIN_STACK),
      },
    };
  }

  /** A see-through button over a shelf object, which shows how it is being touched. */
  private shelfButton(id: ShelfButton, name: string, onClick: () => void): HTMLButtonElement {
    const node = button('', onClick);
    node.className = 'shelf-button';
    node.setAttribute('aria-label', name);
    if (id !== 'quests') Object.assign(node.style, placed(BUTTON_RECTS[id])); // that one's moves
    const touch = this.touch;
    node.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType === 'mouse') touch.hovered = id;
    });
    node.addEventListener('pointerdown', () => (touch.pressed = id));
    node.addEventListener('pointerup', () => this.letGo(id, 'pressed'));
    node.addEventListener('pointercancel', () => this.letGo(id, 'pressed'));
    node.addEventListener('pointerleave', () => this.letGo(id, 'pressed', 'hovered'));
    node.addEventListener('focus', () => {
      if (node.matches(':focus-visible')) touch.focused = id;
    });
    node.addEventListener('blur', () => this.letGo(id, 'focused'));
    return node;
  }
}

const QUESTS_NAME = {
  none: 'Quests',
  New: 'Quests, Digby has something to say',
  Done: 'Quests, one is done',
};

function bellName({ state, leftMs }: BellStatus): string {
  if (state === 'ready') return 'Ring the dinner bell';
  const left = formatDuration(leftMs);
  return state === 'rush' ? `Dinner rush! ${left}` : `Dinner bell in ${left}`;
}

const px = (hudPixels: number): string => `${hudPixels * HUD_PIXEL}px`;
const placed = ({ x, y, w, h }: Rect) => ({
  left: px(x),
  top: px(y),
  width: px(w),
  height: px(h),
});

function side(name: 'left' | 'right' | 'quests', w: number, h: number): HTMLElement {
  const node = el('div', { className: `shelf-side ${name}` });
  Object.assign(node.style, { width: px(w), height: px(h) });
  return node;
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const node = document.createElement('canvas');
  Object.assign(node, { width: w, height: h });
  Object.assign(node.style, { width: px(w), height: px(h) });
  return node;
}

/** Empties a canvas and returns how to paint on it. */
function cleared(node: HTMLCanvasElement): Fill {
  const context = contextOf(node);
  context.clearRect(0, 0, node.width, node.height);
  return fillOn(context);
}

function setAttribute(node: Element, name: string, value: string): void {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}
