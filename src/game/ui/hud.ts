import './hud.css';
import type { CookOption } from '../../sim/kitchen';
import { RECIPES, type RecipeId } from '../../sim/recipes';
import { formatDuration } from '../format';

/** Callbacks for the HUD's buttons. */
export interface HudActions {
  onToggleEdit: () => void;
  onHire: () => void;
}

/**
 * The HTML layer over the game: the top bar (hire, stats, edit) and the cook menu. Holds no game rules;
 * it shows what it is given and reports clicks.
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
    this.hireButton = el('button', { textContent: 'Hire' });
    this.hireButton.addEventListener('click', actions.onHire);
    this.stats = el('div', { className: 'hud-stats', 'data-testid': 'stats' });
    this.editButton = el('button', { textContent: 'Edit' });
    this.editButton.setAttribute('aria-pressed', 'false');
    this.editButton.addEventListener('click', actions.onToggleEdit);
    bar.append(this.hireButton, this.stats, this.editButton);
    this.root.append(bar);
    parent.append(this.root);
  }

  /** `cost` is what the next worker costs, or null when the staff is full. */
  setHire(cost: number | null, canHire: boolean): void {
    const text = cost === null ? 'Staff full' : `Hire worker — ${cost} coins`;
    if (this.hireButton.textContent !== text) this.hireButton.textContent = text;
    if (this.hireButton.disabled === canHire) this.hireButton.disabled = !canHire;
  }

  setStats(coins: number, xp: number): void {
    const text = `Coins ${coins}   XP ${xp}`;
    if (this.stats.textContent !== text) this.stats.textContent = text;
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
      const button = el('button', {});
      button.disabled = result !== 'ok';
      button.append(
        `${recipe.name} — ${recipe.cost} coins`,
        el('span', {
          className: 'recipe-stats',
          textContent: `${time} · ${recipe.servings} servings · ${recipe.price} each`,
        }),
      );
      button.addEventListener('click', () => {
        this.closeMenu();
        onPick(id);
      });
      const item = el('li', {});
      item.append(button);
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
