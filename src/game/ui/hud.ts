import { PRESET_IDS, presetInfo, type PresetId } from '../../sim/presets';
import './hud.css';
import { SHOP } from '../../sim/catalog';
import type { BookId } from '../../sim/books';
import type { Unlocks } from '../../sim/levels';
import { countOf } from '../format';
import type { AwayReport } from '../../sim/away';
import type { Choice, Offer } from '../../sim/offers';
import { zombieName } from '../zombieEntries';
import type { Frenzy } from '../../sim/frenzy';
import { button, choiceList, el } from './dom';
import { awayView } from './awayView';
import { offerPortrait, OfferTags, optionWords } from './offers';
import { FrenzyMeter } from './frenzyMeter';
import { BookcaseView, type BookcaseActions, type BookcaseStatus } from './bookcase/bookcaseView';
import { BrainView, type BrainActions } from './brain/brainView';
import type { BrainStatus } from './brain/brainWords';
import {
  EncyclopediaView,
  type EncyclopediaActions,
  type ScrapbookContent,
} from './encyclopedia/encyclopediaView';
import { QuestView, type QuestActions } from './quests/questView';
import type { QuestStatus } from './quests/status';
import { booksOnHud, forSale } from './shelf/parcel';
import type { ShopStatus } from './shop/goods';
import { ShopView, type ShopActions } from './shop/shopView';
import type { ForSale } from './sell/sellWords';
import { SellTag, type SellActions } from './sell/sellTag';
import { ShelfView, type ShelfActions, type ShelvesStatus } from './shelf/shelfView';

/** The restaurant as the HUD shows it. */
export interface HudStatus
  extends
    Omit<ShelvesStatus, 'books' | 'parcel' | 'booksOut'>,
    Omit<BookcaseStatus, 'hud' | 'onStove'> {
  skills: BrainStatus;
  /** What the shop shows; only asked for while it is open. */
  shop: () => ShopStatus;
  /** What the quest board shows; only asked for while it is open. */
  quests: () => QuestStatus;
  /** What is selected in Edit mode, for the Sell tag. */
  forSale: ForSale | null;
  /** Who has been in, and the stats; only asked for while the scrapbook is open. */
  scrapbook: () => ScrapbookContent;
  frenzy: Frenzy;
  /** The VIPs that can be told what to do. */
  offers: readonly Offer[];
}

/** Callbacks for the HUD's buttons. */
export interface HudActions
  extends
    ShelfActions,
    SellActions,
    BookcaseActions,
    BrainActions,
    ShopActions,
    EncyclopediaActions,
    QuestActions {
  onChoose: (customerId: number, choice: Choice) => void;
  /** Dev mode cheats; the buttons only exist when these are given. */
  dev?: DevActions;
}

export interface DevActions {
  onAddCoins: () => void;
  onLevelUp: () => void;
  onMeetEveryone: () => void;
  onFillMeter: () => void;
  onFinishQuests: () => void;
  /** The ready-made restaurant being played, or null for the player's own. */
  preset: PresetId | null;
  onPreset: (preset: PresetId | null) => void;
}

interface MenuOption {
  label: string;
  detail: string;
  enabled: boolean;
  onPick: () => void;
}

/** How long the level-up banner stays up (it fades out over the end of it, see hud.css). */
const BANNER_MS = 4000;

/**
 * The HTML layer over the game: the shelves in the bottom corners (shelf/shelfView.ts), the panels
 * (a counter's food), the cookbook (bookcase/bookcaseView.ts), the skill tree (brain/brainView.ts),
 * the shop (shop/shopView.ts), the quest board (quests/questView.ts), the zombie scrapbook (encyclopedia/encyclopediaView.ts) and the
 * level-up banner. Holds no game rules; it shows what it is given and reports clicks.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly shelves: ShelfView;
  private readonly sellTag: SellTag;
  private readonly frenzyMeter = new FrenzyMeter();
  private readonly offerTags = new OfferTags((offer) => this.openOffer(offer));
  /** The cookbook. */
  private readonly bookcase: BookcaseView;
  /** The skill tree. */
  private readonly brain: BrainView;
  private readonly shop: ShopView;
  private readonly quests: QuestView;
  /** The zombies who have been in. */
  private readonly encyclopedia: EncyclopediaView;
  /** Whether the cookbook was opened by tapping a stove. */
  private onStove = false;
  private menu: HTMLElement | null = null;
  /** The books on sale the player has seen in the bookcase; the others wear a New sticker. */
  private readonly lookedAt = new Set<BookId>();
  /** Level-up banners, stacked so quick level-ups don't cover each other. */
  private readonly banners: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly actions: HudActions,
  ) {
    this.root = el('div', { id: 'ui' });
    this.shelves = new ShelfView(actions);
    this.sellTag = new SellTag(actions);
    this.banners = el('div', { className: 'banners' });
    const top = el('div', { className: 'hud-top' });
    top.append(this.frenzyMeter.root, this.offerTags.root);
    this.root.append(top, this.shelves.root, this.sellTag.root, this.banners);
    this.bookcase = new BookcaseView(this.root, actions);
    this.brain = new BrainView(this.root, actions);
    this.shop = new ShopView(this.root, actions);
    this.quests = new QuestView(this.root, actions);
    this.encyclopedia = new EncyclopediaView(this.root, actions);
    const { dev } = actions;
    if (dev) {
      const cheats = el('div', { className: 'hud-cheats' });
      cheats.append(
        button(dev.preset ? `Preset: ${presetInfo(dev.preset).name}` : 'Presets', () =>
          this.openPresets(dev),
        ),
        button('+100 coins', dev.onAddCoins),
        button('Level up', dev.onLevelUp),
        button('Meet everyone', dev.onMeetEveryone),
        button('Fill meter', dev.onFillMeter),
        button('Finish quests', dev.onFinishQuests),
      );
      top.classList.add('under-cheats');
      this.root.append(cheats);
    }
    parent.append(this.root);
  }

  /** Shows the restaurant as it is; called every frame, with the frame's time in ms. */
  update(status: HudStatus, nowMs: number): void {
    const { shelf } = status;
    const { bookcase } = this;
    if (bookcase.isWhole) for (const id of forSale(shelf)) this.lookedAt.add(id);
    const hud = booksOnHud(shelf, this.lookedAt);
    bookcase.update({ ...status, hud, onStove: this.onStove }, nowMs);
    this.brain.update(status.skills, nowMs);
    this.shop.update(status.coins, status.shop, nowMs);
    this.quests.update(status.quests, nowMs);
    this.encyclopedia.update(status.scrapbook, nowMs);
    this.frenzyMeter.update(status.frenzy);
    this.offerTags.update(status.offers);
    this.sellTag.update(status.editing, status.forSale);
    this.shelves.update({ ...status, ...hud, booksOut: bookcase.isUp }, nowMs);
  }

  /** Announces a new level and what it brought. */
  showLevelUp(level: number, unlocks: Unlocks): void {
    const gains = [`+${countOf(unlocks.brains, 'brain')}`];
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

  openShop(): void {
    this.closeMenu();
    this.clearNotices(); // what was just bought would cover the merchant
    this.shop.show();
  }

  openQuests(): void {
    this.closeMenu();
    this.clearNotices(); // that a quest is done is on the board
    this.quests.show();
  }

  /** The scrapbook of the zombies who have been in. */
  openGuests(): void {
    this.closeMenu();
    this.clearNotices(); // who has just come in would cover the photos
    this.encyclopedia.show();
  }

  private clearNotices(): void {
    for (const notice of this.banners.querySelectorAll('.notice-banner')) notice.remove();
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

  /** The cookbook, or the same one now cooking on another stove. */
  openCookbook(onStove: boolean): void {
    this.menu?.remove();
    this.menu = null;
    this.brain.close();
    this.shop.close();
    this.quests.close();
    this.encyclopedia.close();
    this.onStove = onStove;
    this.bookcase.show();
  }

  /** A counter's food and Throw out, built by counterView.ts. */
  openCounter(content: HTMLElement): void {
    this.openPanel('Counter', content);
  }

  /** What the diner did while the player was away. */
  openAway(report: AwayReport): void {
    this.openPanel('While you were away', awayView(report));
  }

  openBrain(): void {
    this.closeMenu();
    this.brain.show();
  }

  /** What a VIP can be told, beside its portrait. */
  openOffer({ customer, choices }: Offer): void {
    this.openMenu(
      zombieName(customer.look),
      choices.map((choice) => ({
        ...optionWords(choice),
        enabled: true,
        onPick: () => this.actions.onChoose(customer.id, choice),
      })),
      offerPortrait(customer.look),
    );
  }

  /** A panel of choices, under a picture if it has one; picking one closes it. */
  private openMenu(title: string, options: MenuOption[], picture?: HTMLElement): void {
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
    this.openPanel(title, choiceList(...picks), picture);
  }

  /** Replaces any open panel with a new one holding `list`, and a Close button. */
  private openPanel(title: string, list: HTMLElement, picture?: HTMLElement): void {
    this.closeMenu();
    this.menu = el('div', { className: 'panel', role: 'dialog', 'aria-label': title });
    const close = button('Close', () => this.closeMenu());
    close.className = 'panel-close';
    this.menu.append(el('h2', { textContent: title }), ...(picture ? [picture] : []), list, close);
    this.root.append(this.menu);
  }

  closeMenu(): void {
    this.bookcase.close();
    this.brain.close();
    this.shop.close();
    this.quests.close();
    this.encyclopedia.close();
    this.menu?.remove();
    this.menu = null;
  }

  destroy(): void {
    this.bookcase.destroy();
    this.brain.destroy();
    this.shop.destroy();
    this.quests.destroy();
    this.encyclopedia.destroy();
    this.root.remove();
  }
}
