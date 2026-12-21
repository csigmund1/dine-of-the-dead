import { dishInfo } from '../../sim/dishes';
import type { Dish } from '../../sim/recipes';
import type { ThrowOutSplit } from '../../sim/throwOut';
import { dishImageUrl } from '../artUrls';
import { countOf } from '../format';
import { button, choiceList, el } from './dom';

/** What the counter panel shows: the dish on the counter and what throwing it out would do. */
export interface CounterInfo {
  dish: Dish;
  /** `kept` servings are ordered and stay; `thrown` would go (none: Throw out is greyed out). */
  split: ThrowOutSplit;
}

/**
 * A counter's food: the dish, its servings and how many are ordered, and Throw out, which asks
 * first in the same panel ("Yes" calls `onThrowOut`, "No" goes back).
 */
export function counterView({ dish, split }: CounterInfo, onThrowOut: () => void): HTMLElement {
  const root = el('div', { className: 'counter-view' });
  const name = dishInfo(dish.recipeId).name;

  const showDish = (): void => {
    const about = el('div', { className: 'counter-dish' });
    const text = el('div', { className: 'recipe-text' });
    text.append(
      el('strong', { textContent: name }),
      el('span', { textContent: countOf(dish.servings, 'serving') }),
    );
    if (split.kept > 0) {
      text.append(
        el('span', { textContent: `${split.kept} ordered` }),
        el('span', {
          className: 'option-detail',
          textContent: 'Ordered servings stay until they are served',
        }),
      );
    }
    about.append(el('img', { src: dishImageUrl(dish.recipeId), alt: '' }), text);

    const throwButton = button('Throw out', showConfirm);
    if (split.thrown === 0) {
      throwButton.disabled = true;
      throwButton.append(
        el('span', { className: 'option-detail', textContent: 'Every serving is ordered' }),
      );
    }
    root.replaceChildren(about, choiceList(throwButton));
  };

  const showConfirm = (): void => {
    const question = el('p', {
      className: 'counter-question',
      textContent: `Throw out ${countOf(split.thrown, 'serving')} of ${name}?`,
    });
    root.replaceChildren(question, choiceList(button('Yes', onThrowOut), button('No', showDish)));
  };

  showDish();
  return root;
}
