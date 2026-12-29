import { dishInfo, type DishId } from '../../sim/dishes';
import type { Look } from '../../sim/looks';
import type { Choice, Offer } from '../../sim/offers';
import { countOf, formatDuration } from '../format';
import { zombieName } from '../zombieEntries';
import { button, el } from './dom';
import { loadFrames } from './spritePictures';

/** What the player reads about the VIPs that can be told what to do (sim/offers.ts). */

const nameOf = (dish: DishId): string => dishInfo(dish).name;

export const cutWords = (dish: DishId, savedMs: number): string =>
  `The Sous-Chef cut ${formatDuration(savedMs)} off ${nameOf(dish)}.`;

/** Said once the player has chosen. */
export function chosenWords(choice: Choice): string {
  switch (choice.kind) {
    case 'cut':
      return cutWords(choice.dish, choice.savesMs);
    case 'extra':
      return `The Sous-Chef added ${countOf(choice.servings, 'serving')} of ${nameOf(choice.dish)}.`;
    case 'eat':
      return `The Glutton will have ${nameOf(choice.dish)}.`;
  }
}

/** A choice in the VIP's window. */
export function optionWords(choice: Choice): { label: string; detail: string } {
  const label = nameOf(choice.dish);
  switch (choice.kind) {
    case 'cut':
      return { label, detail: `Ready ${formatDuration(choice.savesMs)} sooner` };
    case 'extra':
      return { label, detail: `${countOf(choice.servings, 'more serving')} in the pot` };
    case 'eat':
      return { label, detail: 'He decides how many' };
  }
}

/** Large enough to see who it is. */
const PORTRAIT_SCALE = 2;

/** A VIP's picture for its window; empty until it has loaded. */
export function offerPortrait(look: Look): HTMLElement {
  const frame = el('div', { className: 'offer-portrait' });
  void loadFrames(look, ['still'], () => 'idle-se-0').then(({ still }) => {
    const canvas = el('canvas', { 'aria-hidden': 'true' });
    canvas.width = still.width;
    canvas.height = still.height;
    canvas.style.width = `${still.width * PORTRAIT_SCALE}px`;
    canvas.getContext('2d')?.drawImage(still, 0, 0);
    frame.append(canvas);
  });
  return frame;
}

/** A button for each VIP that can be told something, under the meter. */
export class OfferTags {
  readonly root = el('div', { className: 'offers' });
  private shown = '';
  private offers: readonly Offer[] = [];

  constructor(private readonly onOpen: (offer: Offer) => void) {}

  update(offers: readonly Offer[]): void {
    this.offers = offers;
    const shown = offers.map(({ customer }) => customer.id).join();
    if (shown === this.shown) return;
    this.shown = shown;
    this.root.replaceChildren(
      ...offers.map(({ customer }) =>
        button(`${zombieName(customer.look)}: choose a dish`, () => {
          const now = this.offers.find((offer) => offer.customer.id === customer.id);
          if (now) this.onOpen(now);
        }),
      ),
    );
  }
}
