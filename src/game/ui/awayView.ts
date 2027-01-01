import type { AwayReport } from '../../sim/away';
import { RECIPES, type RecipeId } from '../../sim/recipes';
import { countOf, formatCoins, formatDuration } from '../format';
import { choiceList, el } from './dom';

/** What the diner did while the player was away: a line for each thing that happened. */
export function awayLines({ awayMs, finished, served, coins }: AwayReport): string[] {
  const lines = [`You were gone for ${formatDuration(awayMs - (awayMs % 60_000))}.`];
  const pots = new Map<RecipeId, number>();
  for (const id of finished) pots.set(id, (pots.get(id) ?? 0) + 1);
  for (const [id, times] of pots)
    lines.push(`${RECIPES[id].name} finished cooking${times > 1 ? ` ${times} times` : ''}.`);
  if (served > 0)
    lines.push(`${countOf(served, 'zombie')} ate and paid ${formatCoins(coins)} coins.`);
  return lines;
}

export const awayView = (report: AwayReport): HTMLElement =>
  choiceList(...awayLines(report).map((textContent) => el('span', { textContent })));
