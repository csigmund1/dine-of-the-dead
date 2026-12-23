import { PRESET_IDS, presetInfo, type PresetId } from '../../sim/presets';
import './hud.css';
import { SHOP } from '../../sim/catalog';
import type { BookId } from '../../sim/books';
import type { ItemKind, StationKind } from '../../sim/items';
import { STAFF_SLOT_LEVELS, type Unlocks } from '../../sim/levels';
import { RECIPES } from '../../sim/recipes';
import type { BuyResult, ExpansionOption, ShopOption } from '../../sim/shop';
import type { HireResult } from '../../sim/workers';
import { countOf, formatCoins } from '../format';
import { button, choiceList, el } from './dom';
import { BookcaseView, type BookcaseActions, type BookcaseStatus } from './bookcase/bookcaseView';
import { casePlace } from './bookcase/layout';
import { booksOnHud, forSale } from './shelf/parcel';
import { ShelfView, type ShelfActions, type ShelvesStatus } from './shelf/shelfView';

/** The restaurant as the HUD shows it. */
export interface HudStatus
  extends
    Omit<ShelvesStatus, 'books' | 'parcel' | 'booksOut'>,
    Omit<BookcaseStatus, 'hud' | 'station'> {}

/** Callbacks for the HUD's buttons. */
export interface HudActions extends ShelfActions, BookcaseActions {
  /** Dev mode cheats; the buttons only exist when these are given. */
  dev?: DevActions;
}

export interface DevActions {
  onAddCoins: () => void;
  onLevelUp: () => void;
  /** The ready-made restaurant being played, or null for the player's own. */
  preset: PresetId | null;
  onPreset: (preset: PresetId | null) => void;
}

/** The next worker: whether one can be hired, the price, and the level that opens the place. */
export interface HireOption {
  result: HireResult;
  cost: number;
  /** Null once the staff is as big as it gets. */
  slotLevel: number | null;
}

/** What the shop sells now, and what picking each does. */
export interface ShopMenu {
  coins: number;
  hire: HireOption;
  /** Null once the floor is as big as it gets. */
  expansion: ExpansionOption | null;
  items: ShopOption[];
  onHire: () => void;
  onExpand: () => void;
  onPick: (kind: ItemKind) => void;
}

interface MenuOption {
  label: string;
  detail: string;
  enabled: boolean;
  onPick: () => void;
}

/** A line about what each item is for, in the shop. */
const ITEM_BLURBS: Record<ItemKind, string> = {
  stove: 'Cooks most dishes',
  oven: 'Bakes pies',
  counter: 'Holds one dish for serving',
  table: 'Zombies eat here (needs a chair beside it)',
  chair: 'A seat beside a table',
  sink: 'Where dirty plates go',
};

/** How long the level-up banner stays up (it fades out over the end of it, see hud.css). */
const BANNER_MS = 4000;

/**
 * The HTML layer over the game: the shelves in the bottom corners (shelf/shelfView.ts), the panels
 * (shop, brain, counter), the cookbook (bookcase/bookcaseView.ts) and the level-up banner. Holds no game rules; it shows what it
 * is given and reports clicks.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly shelves: ShelfView;
  /** The cookbook. */
  private readonly bookcase: BookcaseView;
  /** The stove or oven the cookbook was opened for, if one was tapped. */
  private station: StationKind | null = null;
  private menu: HTMLElement | null = null;
  /** The books on sale the player has seen in the bookcase; the others wear a New sticker. */
  private readonly lookedAt = new Set<BookId>();
  /** Level-up banners, stacked so quick level-ups don't cover each other. */
  private readonly banners: HTMLElement;

  constructor(parent: HTMLElement, actions: HudActions) {
    this.root = el('div', { id: 'ui' });
    this.shelves = new ShelfView(actions);
    this.banners = el('div', { className: 'banners' });
    this.root.append(this.shelves.root, this.banners);
    this.bookcase = new BookcaseView(this.root, actions);
    const { dev } = actions;
    if (dev) {
      const cheats = el('div', { className: 'hud-cheats' });
      cheats.append(
        button(dev.preset ? `Preset: ${presetInfo(dev.preset).name}` : 'Presets', () =>
          this.openPresets(dev),
        ),
        button('+100 coins', dev.onAddCoins),
        button('Level up', dev.onLevelUp),
      );
      this.root.append(cheats);
    }
    parent.append(this.root);
    this.placeWindows();
    window.addEventListener('resize', this.placeWindows);
  }

  /** The big windows take the bookcase's place (see .panel-wide in hud.css). */
  private readonly placeWindows = (): void => {
    const { x, y, w, h } = casePlace(window.innerWidth, window.innerHeight);
    for (const [name, value] of Object.entries({ x, y, w, h }))
      this.root.style.setProperty(`--case-${name}`, `${value}px`);
  };

  /** Shows the restaurant as it is; called every frame, with the frame's time in ms. */
  update(status: HudStatus, nowMs: number): void {
    const { shelf } = status;
    const { bookcase } = this;
    if (bookcase.isWhole) for (const id of forSale(shelf)) this.lookedAt.add(id);
    const hud = booksOnHud(shelf, this.lookedAt);
    bookcase.update({ ...status, hud, station: this.station }, nowMs);
    this.shelves.update({ ...status, ...hud, booksOut: bookcase.isUp }, nowMs);
  }

  /** Announces a new level and what it brought. */
  showLevelUp(level: number, unlocks: Unlocks): void {
    const gains = [`+${countOf(unlocks.brains, 'brain')}`];
    for (const id of unlocks.recipes) gains.push(`New recipe: ${RECIPES[id].name}`);
    // Which book it is stays a surprise until the parcel is looked at.
    if (unlocks.books.length > 0) gains.push('A parcel has come for you');
    for (const kind of unlocks.items) gains.push(`New in the shop: ${SHOP[kind].name}`);
    if (unlocks.expansion) gains.push('A bigger floor is for sale');
    if (unlocks.staffSlot) gains.push('You can hire another worker');
    const banner = el('div', { className: 'level-banner', role: 'status' });
    banner.append(
      el('strong', { textContent: `Level ${level}!` }),
      ...gains.map((text) => el('span', { textContent: text })),
    );
    this.pushBanner(banner);
  }

  /** A short notice, such as a VIP's effect, in the same stack as the level-up banners. */
  showNotice(text: string): void {
    this.pushBanner(el('div', { className: 'notice-banner', role: 'status', textContent: text }));
  }

  /** Shows a banner in the stack for BANNER_MS, then removes it. */
  private pushBanner(banner: HTMLElement): void {
    this.banners.append(banner);
    setTimeout(() => banner.remove(), BANNER_MS);
  }

  /**
   * Shows what the shop sells: the next worker, a bigger floor (if there is one left) and the
   * items. Locked or unaffordable ones are disabled.
   */
  openShop({ coins, hire, expansion, items, onHire, onExpand, onPick }: ShopMenu): void {
    const bigger: MenuOption[] = expansion
      ? [
          {
            label: `Bigger floor (${expansion.size}×${expansion.size}) — ${expansion.price} coins`,
            detail:
              expansion.result === 'needsLevel'
                ? unlocksAtText(expansion.level)
                : 'Adds a row and a column; nothing moves',
            enabled: expansion.result === 'ok',
            onPick: onExpand,
          },
        ]
      : [];
    this.openMenu(
      'Shop',
      [
        { ...hireText(hire), enabled: hire.result === 'ok', onPick: onHire },
        ...bigger,
        ...items.map(({ kind, name, price, level, result }) => ({
          label: `${name} — ${price} coins`,
          detail: buyDetail(kind, level, result),
          enabled: result === 'ok',
          onPick: () => onPick(kind),
        })),
      ],
      `You have ${formatCoins(coins)} coins`,
    );
  }

  /** Dev mode: the ready-made restaurants, and the way back to the player's own. */
  private openPresets({ preset, onPreset }: DevActions): void {
    const option = (id: PresetId | null, name: string, detail: string): MenuOption => ({
      label: id === preset ? `${name} (playing${id ? ', tap to restart' : ''})` : name,
      detail,
      enabled: id !== null || preset !== null,
      onPick: () => onPreset(id),
    });
    this.openMenu('Presets', [
      option(null, 'My game', 'Your own save; presets never change it'),
      ...PRESET_IDS.map((id) => {
        const { name, detail } = presetInfo(id);
        return option(id, name, detail);
      }),
    ]);
  }

  /** The cookbook, or the same one now cooking on another stove or oven. */
  openCookbook(station: StationKind | null): void {
    this.menu?.remove();
    this.menu = null;
    this.station = station;
    this.bookcase.show();
  }

  /** A counter's food and Throw out, built by counterView.ts. */
  openCounter(content: HTMLElement): void {
    this.openPanel('Counter', content);
  }

  /** The brain screen: the skill tree, built by brainView.ts. */
  openBrain(content: HTMLElement): void {
    this.openPanel('Brain', content, 'panel-wide panel-brain');
  }

  /** A panel of choices, under a line of text if there is one; picking one closes it. */
  private openMenu(title: string, options: MenuOption[], note = ''): void {
    const picks = options.map((option) => {
      const pick = button('', () => {
        this.closeMenu();
        option.onPick();
      });
      pick.disabled = !option.enabled;
      pick.append(
        option.label,
        el('span', { className: 'option-detail', textContent: option.detail }),
      );
      return pick;
    });
    const content = el('div', {});
    if (note) content.append(el('p', { className: 'menu-note', textContent: note }));
    content.append(choiceList(...picks));
    this.openPanel(title, content);
  }

  /** Replaces any open panel with a new one holding `list`, and a Close button. */
  private openPanel(title: string, list: HTMLElement, variant = ''): void {
    this.closeMenu();
    const className = variant ? `panel ${variant}` : 'panel';
    this.menu = el('div', { className, role: 'dialog', 'aria-label': title });
    const close = button('Close', () => this.closeMenu());
    close.className = 'panel-close';
    this.menu.append(el('h2', { textContent: title }), list, close);
    this.root.append(this.menu);
  }

  closeMenu(): void {
    this.bookcase.close();
    this.menu?.remove();
    this.menu = null;
  }

  destroy(): void {
    window.removeEventListener('resize', this.placeWindows);
    this.bookcase.destroy();
    this.root.remove();
  }
}

const unlocksAtText = (level: number): string => `Unlocks at level ${level}`;

/** The most workers a restaurant can have. */
const MOST_WORKERS = STAFF_SLOT_LEVELS.length;

/** The shop's line for the next worker, with its price or why there is none. */
function hireText({ result, cost, slotLevel }: HireOption): Pick<MenuOption, 'label' | 'detail'> {
  if (result === 'staffFull' || slotLevel === null)
    return { label: 'Hire worker', detail: `Staff full: ${MOST_WORKERS} is the most you can have` };
  const detail =
    result === 'needsLevel'
      ? unlocksAtText(slotLevel)
      : `Cooks, serves and clears plates (up to ${MOST_WORKERS} workers)`;
  return { label: `Hire worker — ${cost} coins`, detail };
}

/** The line under a shop item: why it can't be bought, or else what it is for. */
function buyDetail(kind: ItemKind, level: number, result: BuyResult): string {
  if (result === 'needsLevel') return unlocksAtText(level);
  if (result === 'noRoom') return 'No room on the floor';
  return ITEM_BLURBS[kind];
}
