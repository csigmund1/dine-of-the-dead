import { PRESET_IDS, presetInfo, type PresetId } from '../../sim/presets';
import './hud.css';
import { SHOP } from '../../sim/catalog';
import { BOOKS } from '../../sim/books';
import type { BellResult } from '../../sim/dinnerBell';
import type { ItemKind } from '../../sim/items';
import type { Unlocks } from '../../sim/levels';
import { RECIPES } from '../../sim/recipes';
import type { BuyResult, ExpansionOption, ShopOption } from '../../sim/shop';
import type { HireResult } from '../../sim/workers';
import { countOf, formatDuration } from '../format';
import { button, choiceList, el } from './dom';

/** Callbacks for the HUD's buttons. */
export interface HudActions {
  onToggleEdit: () => void;
  onHire: () => void;
  onShop: () => void;
  onCookbook: () => void;
  onBrain: () => void;
  onBell: () => void;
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

/** What the top bar shows about the restaurant. */
export interface HudStats {
  coins: number;
  level: number;
  xp: number;
  /** Total XP at which the next level is reached. */
  nextLevelXp: number;
  brains: number;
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
 * The HTML layer over the game: the top bar (shop, cookbook, brains, hire, stats, edit), the
 * shop menu, the brain screen (see brainView.ts), the cookbook (shelf and open book, see cookbookView.ts) and the level-up banner. Holds no game rules; it shows what it is given and reports clicks.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly editButton: HTMLButtonElement;
  private readonly hireButton: HTMLButtonElement;
  private readonly brainButton: HTMLButtonElement;
  /** The dinner bell, at the bottom left; hidden until its skill node is owned. */
  private readonly bellButton: HTMLButtonElement;
  private menu: HTMLElement | null = null;
  /** Level-up banners, stacked so quick level-ups don't cover each other. */
  private readonly banners: HTMLElement;

  constructor(parent: HTMLElement, actions: HudActions) {
    this.root = el('div', { id: 'ui' });
    const bar = el('div', { className: 'hud-bar' });
    const shopButton = button('Shop', actions.onShop);
    const cookbookButton = button('Cookbook', actions.onCookbook);
    this.brainButton = button('Brains', actions.onBrain);
    this.hireButton = button('Hire', actions.onHire);
    this.bellButton = button('Dinner bell', actions.onBell);
    this.bellButton.className = 'bell';
    this.bellButton.hidden = true;
    this.stats = el('div', { className: 'hud-stats', 'data-testid': 'stats' });
    this.editButton = button('Edit', actions.onToggleEdit);
    this.editButton.setAttribute('aria-pressed', 'false');
    bar.append(
      shopButton,
      cookbookButton,
      this.brainButton,
      this.hireButton,
      this.stats,
      this.editButton,
    );
    this.banners = el('div', { className: 'banners' });
    this.root.append(bar, this.bellButton, this.banners);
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
  }

  /** `cost` is what the next worker costs; `slotLevel` the level at which it can be hired. */
  setHire(result: HireResult, cost: number, slotLevel: number | null): void {
    const text =
      result === 'staffFull'
        ? 'Staff full'
        : result === 'needsLevel'
          ? `Hire at level ${slotLevel}`
          : `Hire worker — ${cost} coins`;
    if (this.hireButton.textContent !== text) this.hireButton.textContent = text;
    const canHire = result === 'ok';
    if (this.hireButton.disabled === canHire) this.hireButton.disabled = !canHire;
  }

  setStats({ coins, level, xp, nextLevelXp, brains }: HudStats): void {
    const text = `Lv ${level} · XP ${xp}/${nextLevelXp} · Coins ${coins}`;
    if (this.stats.textContent !== text) this.stats.textContent = text;
    const brainText = `Brains ${brains}`;
    if (this.brainButton.textContent !== brainText) this.brainButton.textContent = brainText;
  }

  /** The dinner bell: whether it can be rung, and the sim time left of its rush and cooldown. */
  setBell(result: BellResult, rushMs: number, cooldownMs: number): void {
    const text =
      rushMs > 0
        ? `Dinner rush! ${formatDuration(rushMs)}`
        : cooldownMs > 0
          ? `Dinner bell in ${formatDuration(cooldownMs)}`
          : 'Ring the dinner bell';
    const bell = this.bellButton;
    if (bell.textContent !== text) bell.textContent = text;
    bell.hidden = result === 'notOwned';
    bell.disabled = result !== 'ok';
    bell.classList.toggle('rush', rushMs > 0);
  }

  /** Announces a new level and what it brought. */
  showLevelUp(level: number, unlocks: Unlocks): void {
    const gains = [`+${countOf(unlocks.brains, 'brain')}`];
    for (const id of unlocks.recipes) gains.push(`New recipe: ${RECIPES[id].name}`);
    for (const id of unlocks.books) gains.push(`New cookbook for sale: ${BOOKS[id].name}`);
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

  setEditMode(on: boolean): void {
    this.editButton.textContent = on ? 'Done' : 'Edit';
    this.editButton.setAttribute('aria-pressed', String(on));
  }

  /**
   * Shows what the shop sells: a bigger floor (if there is one left) and the items. Locked or
   * unaffordable ones are disabled.
   */
  openShop(
    expansion: ExpansionOption | null,
    options: ShopOption[],
    onExpand: () => void,
    onPick: (kind: ItemKind) => void,
  ): void {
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
    this.openMenu('Shop', [
      ...bigger,
      ...options.map(({ kind, name, price, level, result }) => ({
        label: `${name} — ${price} coins`,
        detail: buyDetail(kind, level, result),
        enabled: result === 'ok',
        onPick: () => onPick(kind),
      })),
    ]);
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

  /** The cookbook: a shelf or an open book, built by cookbookView.ts. */
  openCookbook(content: HTMLElement): void {
    this.openPanel('Cookbook', content, 'panel-wide panel-cookbook');
  }

  /** A counter's food and Throw out, built by counterView.ts. */
  openCounter(content: HTMLElement): void {
    this.openPanel('Counter', content);
  }

  /** The brain screen: the skill tree, built by brainView.ts. */
  openBrain(content: HTMLElement): void {
    this.openPanel('Brain', content, 'panel-wide panel-brain');
  }

  /** A panel of choices; picking one closes it. */
  private openMenu(title: string, options: MenuOption[]): void {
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
    this.openPanel(title, choiceList(...picks));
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
    this.menu?.remove();
    this.menu = null;
  }

  destroy(): void {
    this.root.remove();
  }
}

const unlocksAtText = (level: number): string => `Unlocks at level ${level}`;

/** The line under a shop item: why it can't be bought, or else what it is for. */
function buyDetail(kind: ItemKind, level: number, result: BuyResult): string {
  if (result === 'needsLevel') return unlocksAtText(level);
  if (result === 'noRoom') return 'No room on the floor';
  return ITEM_BLURBS[kind];
}
