import { button, el } from './dom';
import type { Hit, Touched } from './tags';

/** A picture that fills the window: screen pixels to one of its own, and its size in those. */
export interface PictureSize {
  scale: number;
  screen: { w: number; h: number };
}

/**
 * Real, see-through buttons over what is drawn on a canvas (the bookcase, the brain), so the mouse,
 * touch, the keyboard and screen readers all work. A button is kept for as long as its thing is on
 * screen. Give `parent` the class `on-picture` (hud.css).
 */
export class HitLayer {
  readonly touched: Touched = { hovered: null, pressed: null, focused: null };
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly hits = new Map<string, Hit>();
  /** The dishes on the open pages: each one's words, and its Cook button. */
  private readonly rows = el('ul', { className: 'bookcase-dishes' });
  private shownRows = '';

  /** `parent` is where the buttons go; it takes the focus when a focused button disappears. */
  constructor(private readonly parent: HTMLElement) {
    parent.append(this.rows);
  }

  /** Shows `hits`, laid out from the corner of `box`; what is off the screen is cut off. */
  sync(hits: readonly Hit[], box: { x: number; y: number }, { scale, screen }: PictureSize): void {
    const px = (n: number) => `${n * scale}px`;
    const here = new Set(hits.map(({ id }) => id));
    for (const [id, node] of this.buttons) if (!here.has(id)) this.remove(id, node);
    for (const hit of hits) {
      const node = this.buttons.get(hit.id) ?? this.add(hit);
      this.hits.set(hit.id, hit);
      const [left, top] = [Math.max(0, hit.x), Math.max(0, hit.y)];
      const w = Math.min(screen.w, hit.x + hit.w) - left;
      const h = Math.min(screen.h, hit.y + hit.h) - top;
      const style = `left:${px(left - box.x)};top:${px(top - box.y)};width:${px(w)};height:${px(h)}${hit.onTop ? ';z-index:1' : ''}`;
      if (node.dataset.place !== style) {
        node.dataset.place = style;
        node.style.cssText = style;
      }
      if (!hit.extra && node.getAttribute('aria-label') !== hit.name)
        node.setAttribute('aria-label', hit.name);
      const disabled = String(hit.disabled ?? false);
      if (node.getAttribute('aria-disabled') !== disabled)
        node.setAttribute('aria-disabled', disabled);
    }
  }

  /** Puts the keyboard on one of the buttons, if it is there. */
  focus(id: string): void {
    this.buttons.get(id)?.focus({ preventScroll: true });
  }

  /** The dishes a screen reader finds on the open pages. */
  describe(rows: readonly { id: string; spoken: string }[]): void {
    const text = JSON.stringify(rows);
    if (text === this.shownRows) return;
    this.shownRows = text;
    this.rows.replaceChildren(
      ...rows.map(({ id, spoken }) => {
        const row = el('li', { className: 'cookbook-recipe', 'data-dish': id });
        row.append(el('span', { className: 'visually-hidden', textContent: spoken }));
        return row;
      }),
    );
    for (const [id, node] of this.buttons) {
      const hit = this.hits.get(id);
      if (hit?.row) this.place(node, hit);
    }
  }

  private add(hit: Hit): HTMLButtonElement {
    const { id } = hit;
    const node = button('', () => {
      const now = this.hits.get(id);
      if (now && !now.disabled) now.onPress();
    });
    node.dataset.hit = id;
    if (hit.extra) {
      node.tabIndex = -1;
      node.setAttribute('aria-hidden', 'true');
    }
    const touched = this.touched;
    const letGo = (...keys: (keyof Touched)[]) => {
      for (const key of keys) if (touched[key] === id) touched[key] = null;
    };
    node.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType === 'mouse') touched.hovered = id;
    });
    node.addEventListener('pointerleave', () => letGo('hovered', 'pressed'));
    node.addEventListener('pointerdown', () => (touched.pressed = id));
    node.addEventListener('pointerup', () => letGo('pressed'));
    node.addEventListener('pointercancel', () => letGo('pressed'));
    node.addEventListener('focus', () => {
      if (node.matches(':focus-visible')) touched.focused = id;
    });
    node.addEventListener('blur', () => letGo('focused'));
    this.buttons.set(id, node);
    this.place(node, hit);
    return node;
  }

  private place(node: HTMLButtonElement, hit: Hit | undefined): void {
    const row = hit?.row && this.rows.querySelector(`[data-dish="${hit.row}"]`);
    (row || this.parent).append(node);
  }

  private remove(id: string, node: HTMLButtonElement): void {
    const focused = document.activeElement === node;
    node.remove();
    this.buttons.delete(id);
    this.hits.delete(id);
    for (const key of ['hovered', 'pressed', 'focused'] as const)
      if (this.touched[key] === id) this.touched[key] = null;
    if (focused) this.parent.focus({ preventScroll: true });
  }
}
