import './hud.css';
import type { CookOption } from '../../sim/kitchen';
import { RECIPES, type RecipeId } from '../../sim/recipes';
import { formatDuration } from '../format';

/**
 * The HTML layer over the game: stats, the Edit button and the cook menu. Holds no game rules;
 * it shows what it is given and reports clicks.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly editButton: HTMLButtonElement;
  private menu: HTMLElement | null = null;

  constructor(parent: HTMLElement, onToggleEdit: () => void) {
    this.root = el('div', { id: 'ui' });
    this.stats = el('div', { className: 'hud-stats', 'data-testid': 'stats' });
    this.editButton = el('button', { className: 'hud-edit', textContent: 'Edit' });
    this.editButton.setAttribute('aria-pressed', 'false');
    this.editButton.addEventListener('click', onToggleEdit);
    this.root.append(this.stats, this.editButton);
    parent.append(this.root);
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
