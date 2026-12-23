import './shelf.css';
import type { BookId } from '../../../sim/books';
import type { BellStatus } from '../../../sim/dinnerBell';
import type { LevelProgress } from '../../../sim/levels';
import { HUD_IMAGES, hudImageUrl, type HudImage } from '../../artUrls';
import { countOf, formatCoins, formatDuration } from '../../format';
import { button, contextOf, el } from '../dom';
import { createJarRenderer, JAR_SIZE, type DrawJar } from './jar';
import {
  BUTTON_RECTS,
  COINS_RECT,
  JAR,
  LEFT,
  paintLeft,
  paintRight,
  RIGHT,
  type Parcel,
  type ShelfArt,
  type ShelfButton,
  type ShelfStatus,
  type Touch,
} from './paintShelf';
import { feetOf, withoutOutline, type Feet, type Fill, type Pixels, type Rect } from './pixels';
import { dropHeight, hopHeight } from './hop';
import { STAND_BACK } from './wood';

/** Screen pixels to one HUD pixel. */
const HUD_PIXEL = 2;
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
}

/** Everything the shelves show. */
export interface ShelvesStatus extends ShelfStatus {
  level: number;
  progress: LevelProgress;
}

interface Loaded {
  art: ShelfArt;
  jarFeet: Feet;
  drawJar: DrawJar;
}

/**
 * The HUD's shelves in the bottom corners: the jar and bell on the left; books, bag, Edit sign,
 * brain and coins on the right. Each side is one canvas with a real, see-through button over
 * everything that can be pressed. The jar and the coins let taps through to the game.
 */
export class ShelfView {
  readonly root = el('div', { className: 'shelves' });
  private readonly right = canvas(RIGHT.w, RIGHT.h);
  private readonly left = canvas(LEFT.w, LEFT.h);
  private readonly jar = canvas(JAR_SIZE, JAR_SIZE);
  private readonly coins = el('div', { role: 'img', className: 'shelf-coins' });
  private readonly buttons: Record<ShelfButton, HTMLButtonElement>;
  private readonly touch: Touch = { hovered: null, pressed: null, focused: null };
  private readonly stillness = window.matchMedia('(prefers-reduced-motion: reduce)');
  private loaded: Loaded | null = null;
  /** What each side was last drawn from, so it is only drawn again when that changes. */
  private drawnRight = '';
  private drawnLeft = '';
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
    };
    const { cook, shop, edit, brains, bell } = this.buttons;
    edit.title = 'Edit'; // the only one without a word on it
    edit.setAttribute('aria-pressed', 'false');
    bell.hidden = true;
    this.jar.className = 'shelf-jar';
    this.jar.setAttribute('role', 'img');
    this.jar.style.left = px(JAR.x);
    Object.assign(this.coins.style, placed(COINS_RECT));
    const left = side('left', LEFT.w, LEFT.h);
    left.append(this.left, this.jar, bell);
    const right = side('right', RIGHT.w, RIGHT.h);
    right.append(this.right, this.coins, edit, shop, cook, brains);
    this.root.append(left, right);
    void this.load();
  }

  /** Shows the restaurant as it is at `nowMs` (real time, which moves the brine). */
  update(status: ShelvesStatus, nowMs: number): void {
    this.describe(status);
    if (this.loaded) this.draw(this.loaded, status, nowMs);
    this.lastMs = nowMs;
  }

  /** Names for screen readers; the pictures say the rest. */
  private describe({ coins, brains, editing, bell, level, progress }: ShelvesStatus): void {
    setAttribute(this.coins, 'aria-label', `${formatCoins(coins)} coins`);
    setAttribute(
      this.jar,
      'aria-label',
      `Level ${level}, ${progress.earned} of ${progress.needed} XP`,
    );
    setAttribute(this.buttons.brains, 'aria-label', `Brains, ${countOf(brains, 'point')} to spend`);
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
    const { coins, brains, books, parcel, booksOut, editing, bell, level, progress } = status;
    const touch = this.touch;
    const lift = this.parcelLift(parcel, nowMs);
    const right = JSON.stringify([coins, brains, books, parcel, booksOut, lift, editing, touch]);
    if (right !== this.drawnRight) {
      paintRight(cleared(this.right), art, status, touch, lift);
      this.drawnRight = right;
    }
    // The bell's label counts whole seconds.
    const left = JSON.stringify([bell?.state, Math.ceil((bell?.leftMs ?? 0) / 1000), touch]);
    if (left !== this.drawnLeft) {
      paintLeft(cleared(this.left), art, jarFeet, bell, touch);
      this.drawnLeft = left;
    }
    const fill = progress.earned / progress.needed;
    const seconds = Math.max(0, nowMs - this.lastMs) / 1000;
    const still = this.stillness.matches;
    this.shownFill ??= fill;
    this.shownFill += (fill - this.shownFill) * (still ? 1 : 1 - Math.exp(-JAR_EASE * seconds));
    drawJar(this.shownFill, still ? 0 : nowMs / 1000, level);
  }

  /** How high the parcel is: it drops onto the shelf when it comes, then hops until looked at. */
  private parcelLift(parcel: Parcel | null, nowMs: number): number {
    if (parcel?.book !== this.parcel) {
      if (parcel && this.parcel !== undefined) this.parcelCameMs = nowMs;
      this.parcel = parcel?.book ?? null;
    }
    if (!parcel || this.stillness.matches) return 0;
    const drop = dropHeight(nowMs - this.parcelCameMs);
    return drop > 0 || !parcel.isNew ? drop : hopHeight(nowMs);
  }

  private async load(): Promise<void> {
    const images = Object.fromEntries(
      await Promise.all(HUD_IMAGES.map(async (name) => [name, await loadImage(name)] as const)),
    ) as Record<HudImage, HTMLImageElement>;
    const object = (name: HudImage) => withoutOutline(pixelsOf(images[name]));
    const drawJar = createJarRenderer(
      this.jar,
      images['jar-shell'],
      images['jar-eye'],
      images['jar-bone'],
    );
    drawJar(0, 0, 1); // to see what it stands on
    const jarFeet = feetOf(pixelsOf(this.jar));
    this.jar.style.top = px(JAR.shelf - STAND_BACK - jarFeet.floor);
    this.loaded = {
      jarFeet,
      drawJar,
      art: {
        brain: object('brain'),
        bell: object('bell'),
        bag: object('bag'),
        sign: object('sign'),
        signOn: object('sign-on'),
        coins: pixelsOf(images.coins, COIN_STACK),
      },
    };
  }

  /** A see-through button over a shelf object, which shows how it is being touched. */
  private shelfButton(id: ShelfButton, name: string, onClick: () => void): HTMLButtonElement {
    const node = button('', onClick);
    node.className = 'shelf-button';
    node.setAttribute('aria-label', name);
    Object.assign(node.style, placed(BUTTON_RECTS[id]));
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

function side(name: 'left' | 'right', w: number, h: number): HTMLElement {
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
  return (x, y, w, h, color) => {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  };
}

async function loadImage(name: HudImage): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = hudImageUrl(name);
  await image.decode();
  return image;
}

function pixelsOf(
  source: HTMLImageElement | HTMLCanvasElement,
  { x, y, w, h } = { x: 0, y: 0, w: source.width, h: source.height },
): Pixels {
  const copy = document.createElement('canvas');
  Object.assign(copy, { width: w, height: h });
  const context = contextOf(copy);
  context.drawImage(source, -x, -y);
  const { data } = context.getImageData(0, 0, w, h);
  return Array.from({ length: h }, (_, row) =>
    Array.from({ length: w }, (_, column) => {
      const [r = 0, g = 0, b = 0, a = 0] = data.subarray(4 * (row * w + column));
      return a ? `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}` : null;
    }),
  );
}

function setAttribute(node: Element, name: string, value: string): void {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}
