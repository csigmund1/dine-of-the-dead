import './hud.css';
import { SHOP } from '../../sim/catalog';
import type { CookbookEntry } from '../../sim/cookbook';
import type { CookOption } from '../../sim/kitchen';
import type { ItemKind } from '../../sim/items';
import type { Unlocks } from '../../sim/levels';
import { RECIPES, type RecipeId } from '../../sim/recipes';
import type { BuyResult, ExpansionOption, ShopOption } from '../../sim/shop';
import type { HireResult } from '../../sim/workers';
import { formatDuration } from '../format';

/** Callbacks for the HUD's buttons. */
export interface HudActions {
  onToggleEdit: () => void;
  /** Turns the item selected in edit mode. */
  onTurn: () => void;
  onHire: () => void;
  onShop: () => void;
  onCookbook: () => void;
  /** Dev mode cheats; the buttons only exist when these are given. */
  dev?: DevActions;
}

export interface DevActions {
  onAddCoins: () => void;
  onLevelUp: () => void;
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
 * The HTML layer over the game: the top bar (shop, cookbook, hire, stats, edit), the cook and shop
 * menus, the cookbook and the level-up banner. Holds no game rules; it shows what it is given and reports clicks.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly editButton: HTMLButtonElement;
  private readonly turnButton: HTMLButtonElement;
  private readonly hireButton: HTMLButtonElement;
  private menu: HTMLElement | null = null;
  /** Level-up banners, stacked so quick level-ups don't cover each other. */
  private readonly banners: HTMLElement;

  constructor(parent: HTMLElement, actions: HudActions) {
    this.root = el('div', { id: 'ui' });
    const bar = el('div', { className: 'hud-bar' });
    const shopButton = button('Shop', actions.onShop);
    const cookbookButton = button('Cookbook', actions.onCookbook);
    this.hireButton = button('Hire', actions.onHire);
    this.stats = el('div', { className: 'hud-stats', 'data-testid': 'stats' });
    this.editButton = button('Edit', actions.onToggleEdit);
    this.editButton.setAttribute('aria-pressed', 'false');
    this.turnButton = button('Turn', actions.onTurn);
    this.turnButton.hidden = true;
    bar.append(
      shopButton,
      cookbookButton,
      this.hireButton,
      this.stats,
      this.turnButton,
      this.editButton,
    );
    this.banners = el('div', { className: 'banners' });
    this.root.append(bar, this.banners);
    if (actions.dev) {
      const cheats = el('div', { className: 'hud-cheats' });
      cheats.append(
        button('+100 coins', actions.dev.onAddCoins),
        button('Level up', actions.dev.onLevelUp),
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
    const text = `Lv ${level} · XP ${xp}/${nextLevelXp} · Coins ${coins} · Brains ${brains}`;
    if (this.stats.textContent !== text) this.stats.textContent = text;
  }

  /** Announces a new level and what it brought. */
  showLevelUp(level: number, unlocks: Unlocks): void {
    const gains = [`+${unlocks.brains} brain${unlocks.brains === 1 ? '' : 's'}`];
    for (const id of unlocks.recipes) gains.push(`New recipe: ${RECIPES[id].name}`);
    for (const kind of unlocks.items) gains.push(`New in the shop: ${SHOP[kind].name}`);
    if (unlocks.expansion) gains.push('A bigger floor is for sale');
    if (unlocks.staffSlot) gains.push('You can hire another worker');
    const banner = el('div', { className: 'level-banner', role: 'status' });
    banner.append(
      el('strong', { textContent: `Level ${level}!` }),
      ...gains.map((text) => el('span', { textContent: text })),
    );
    this.banners.append(banner);
    setTimeout(() => banner.remove(), BANNER_MS);
  }

  setEditMode(on: boolean): void {
    this.editButton.textContent = on ? 'Done' : 'Edit';
    this.editButton.setAttribute('aria-pressed', String(on));
  }

  /** Shows the Turn button (in edit mode, while an item is selected). */
  setTurnable(on: boolean): void {
    if (this.turnButton.hidden === on) this.turnButton.hidden = !on;
  }

  /** Shows the recipes a station offers; those that can't be cooked now are disabled. */
  openCookMenu(options: CookOption[], onPick: (id: RecipeId) => void): void {
    this.openMenu(
      'Cook',
      'Cook a dish',
      options.map(({ id, result, cookMs }) => {
        const recipe = RECIPES[id];
        return {
          label: `${recipe.name} — ${recipe.cost} coins`,
          detail: recipeDetail(id, cookMs),
          enabled: result === 'ok',
          onPick: () => onPick(id),
        };
      }),
    );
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
    this.openMenu('Shop', 'Shop', [
      ...bigger,
      ...options.map(({ kind, name, price, level, result }) => ({
        label: `${name} — ${price} coins`,
        detail: buyDetail(kind, level, result),
        enabled: result === 'ok',
        onPick: () => onPick(kind),
      })),
    ]);
  }

  /**
   * Lists every recipe: known ones with their name and stats, locked ones as "???" (their art will
   * be a silhouette) with the level that teaches them.
   */
  openCookbook(entries: CookbookEntry[]): void {
    const list = el('ul', {});
    for (const { id, known, cookMs } of entries) {
      const recipe = RECIPES[id];
      const item = el('li', { className: known ? 'recipe' : 'recipe locked' });
      const lines = known
        ? [
            `${SHOP[recipe.equipment].name} · ${recipe.cost} coins · ${recipe.xp} XP per pot`,
            recipeDetail(id, cookMs),
          ]
        : [unlocksAtText(recipe.level)];
      item.append(
        el('strong', { textContent: known ? recipe.name : '🔒 ???' }),
        ...lines.map((text) => el('span', { className: 'option-detail', textContent: text })),
      );
      list.append(item);
    }
    this.openPanel('Cookbook', 'Cookbook', list);
  }

  /** A panel of choices; picking one closes it. `name` is its accessible name. */
  private openMenu(name: string, title: string, options: MenuOption[]): void {
    const list = el('ul', {});
    for (const option of options) {
      const pick = button('', () => {
        this.closeMenu();
        option.onPick();
      });
      pick.disabled = !option.enabled;
      pick.append(
        option.label,
        el('span', { className: 'option-detail', textContent: option.detail }),
      );
      const item = el('li', {});
      item.append(pick);
      list.append(item);
    }
    this.openPanel(name, title, list);
  }

  /** Replaces any open panel with a new one holding `list`, and a Close button. */
  private openPanel(name: string, title: string, list: HTMLElement): void {
    this.closeMenu();
    this.menu = el('div', { className: 'panel', role: 'dialog', 'aria-label': name });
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

/** A recipe's cook time, servings and price per serving, as menus show them. */
function recipeDetail(id: RecipeId, cookMs: number): string {
  const { servings, price } = RECIPES[id];
  return `${formatDuration(cookMs)} · ${servings} servings · ${price} each`;
}

const unlocksAtText = (level: number): string => `Unlocks at level ${level}`;

/** The line under a shop item: why it can't be bought, or else what it is for. */
function buyDetail(kind: ItemKind, level: number, result: BuyResult): string {
  if (result === 'needsLevel') return unlocksAtText(level);
  if (result === 'noRoom') return 'No room on the floor';
  return ITEM_BLURBS[kind];
}

function button(text: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', { textContent: text });
  node.addEventListener('click', onClick);
  return node;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string>,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className' || key === 'textContent' || key === 'id') node[key] = value;
    else node.setAttribute(key, value);
  }
  return node;
}
