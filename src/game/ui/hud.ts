import './hud.css';
import type { CookOption } from '../../sim/kitchen';
import type { Unlocks } from '../../sim/levels';
import { RECIPES, type RecipeId } from '../../sim/recipes';
import type { HireResult } from '../../sim/workers';
import { formatDuration } from '../format';

/** Callbacks for the HUD's buttons. */
export interface HudActions {
  onToggleEdit: () => void;
  onHire: () => void;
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

/** How long the level-up banner stays up (it fades out over the end of it, see hud.css). */
const BANNER_MS = 4000;

/**
 * The HTML layer over the game: the top bar (hire, stats, edit), the cook menu and the level-up
 * banner. Holds no game rules; it shows what it is given and reports clicks.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly editButton: HTMLButtonElement;
  private readonly hireButton: HTMLButtonElement;
  private menu: HTMLElement | null = null;

  constructor(parent: HTMLElement, actions: HudActions) {
    this.root = el('div', { id: 'ui' });
    const bar = el('div', { className: 'hud-bar' });
    this.hireButton = button('Hire', actions.onHire);
    this.stats = el('div', { className: 'hud-stats', 'data-testid': 'stats' });
    this.editButton = button('Edit', actions.onToggleEdit);
    this.editButton.setAttribute('aria-pressed', 'false');
    bar.append(this.hireButton, this.stats, this.editButton);
    this.root.append(bar);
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
    if (unlocks.staffSlot) gains.push('You can hire another worker');
    const banner = el('div', { className: 'level-banner', role: 'status' });
    banner.append(
      el('strong', { textContent: `Level ${level}!` }),
      ...gains.map((text) => el('span', { textContent: text })),
    );
    this.root.append(banner);
    setTimeout(() => banner.remove(), BANNER_MS);
  }

  setEditMode(on: boolean): void {
    this.editButton.textContent = on ? 'Done' : 'Edit';
    this.editButton.setAttribute('aria-pressed', String(on));
  }

  /** Shows the recipes a station offers; those that can't be cooked now are disabled. */
  openCookMenu(options: CookOption[], onPick: (id: RecipeId) => void): void {
    this.closeMenu();
    const list = el('ul', {});
    for (const { id, result, cookMs } of options) {
      const recipe = RECIPES[id];
      const time = formatDuration(cookMs);
      const pick = button('', () => {
        this.closeMenu();
        onPick(id);
      });
      pick.disabled = result !== 'ok';
      pick.append(
        `${recipe.name} — ${recipe.cost} coins`,
        el('span', {
          className: 'recipe-stats',
          textContent: `${time} · ${recipe.servings} servings · ${recipe.price} each`,
        }),
      );
      const item = el('li', {});
      item.append(pick);
      list.append(item);
    }
    this.menu = el('div', { className: 'panel', role: 'dialog', 'aria-label': 'Cook' });
    this.menu.append(el('h2', { textContent: 'Cook a dish' }), list);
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
