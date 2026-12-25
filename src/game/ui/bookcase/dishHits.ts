import { el } from '../dom';
import { HitLayer } from '../hitLayer';

/** The cookbook's buttons: each dish on the open pages has its words and its Cook button together. */
export class DishHits extends HitLayer {
  private readonly rows = el('ul', { className: 'bookcase-dishes' });
  private shownRows = '';

  constructor(parent: HTMLElement) {
    super(parent);
    parent.append(this.rows);
    this.homeOf = (hit) =>
      (hit?.row && this.rows.querySelector<HTMLElement>(`[data-dish="${hit.row}"]`)) || parent;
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
}
