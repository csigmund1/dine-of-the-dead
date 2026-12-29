import type { PlacedItem } from '../../../sim/items';
import { sellCheck, sellPrice, type SellResult } from '../../../sim/sell';
import type { GameState } from '../../../sim/state';
import { formatCoins } from '../../format';
import { COIN } from '../shelf/font';
import { pieceName } from '../shop/goods';

/** The Sell tag's words, and how large it is. No drawing. */

/** Why an item can't be sold, said when the tag is pressed. */
const CANT_SELL: Record<Exclude<SellResult, 'ok' | 'noItem'>, (kind: string) => string> = {
  lastOne: (kind) => `Your only ${kind} has to stay. Buy another first.`,
  inUse: () => 'Someone is using it.',
  cooking: () => 'There is a dish on it.',
  hasFood: () => 'There is food on it.',
  dirtyPlates: () => 'There are dirty plates on it.',
};

/** Said when the tag is pressed and nothing is selected. */
export const PICK_FIRST = 'Tap something to sell it.';

/** What is selected in Edit mode, as the Sell tag shows it. */
export interface ForSale {
  id: number;
  name: string;
  price: number;
  /** Why it can't be sold now, or null. */
  obstacle: string | null;
}

export function forSaleOf(state: GameState, item: PlacedItem): ForSale {
  const { result } = sellCheck(state, item.id);
  return {
    id: item.id,
    name: pieceName(item),
    price: sellPrice(item.kind),
    obstacle: result === 'ok' || result === 'noItem' ? null : CANT_SELL[result](item.kind),
  };
}

export const sellText = ({ price }: ForSale): string => `Sell ${COIN}${formatCoins(price)}`;
export const askText = ({ price }: ForSale): string => `Sell for ${COIN}${formatCoins(price)}?`;
export const sellName = ({ name, price, obstacle }: ForSale): string =>
  `Sell ${name} for ${formatCoins(price)} coins${obstacle ? `. ${obstacle}` : ''}`;

/** The tag's room in HUD pixels: the question over its two answers. */
export const TAG_SIZE = { w: 104, h: 39 } as const;
