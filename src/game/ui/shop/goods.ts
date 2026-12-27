import { SET_NAMES, SHOP, SHOP_KINDS } from '../../../sim/catalog';
import {
  FURNITURE_SETS,
  type FurnitureSet,
  type ItemKind,
  type PlacedItem,
} from '../../../sim/items';
import type { BoardReason, ShopBoard } from '../../../sim/shopBoard';
import type { ExpansionOption, ShopOption } from '../../../sim/shop';
import type { HireResult } from '../../../sim/workers';
import type { Tile } from '../../../sim/grid';
import { formatCoins } from '../../format';
import { COIN } from '../shelf/font';

/** What the shop sells, and everything that is said about it. No drawing. */

/** The restaurant as the shop shows it. */
export interface ShopStatus {
  coins: number;
  level: number;
  items: readonly (ShopOption & { owned: Record<FurnitureSet, number> })[];
  hire: { result: HireResult; cost: number; slotLevel: number | null };
  workers: number;
  maxWorkers: number;
  /** Null once the floor is as big as it gets. */
  expansion: ExpansionOption | null;
  floorSize: number;
  /** Where the furniture stands, for the plan. */
  furniture: readonly Tile[];
  board: ShopBoard;
}

export type GoodResult = ShopOption['result'] | 'full';

/** The catalogue's parts, each with a tab. A new one needs a name, a colour and its kinds. */
export const PARTS = ['kitchen', 'seats'] as const;
export type Part = (typeof PARTS)[number];
export const PART_NAMES: Record<Part, string> = { kitchen: 'Kitchen', seats: 'Seats' };
/** Each part's pages: a kind of item each, in every style. */
export const PART_KINDS: Record<Part, readonly ItemKind[]> = {
  kitchen: ['stove', 'sink', 'counter'],
  seats: ['table', 'chair'],
};
export const KIND_PAGES: Record<ItemKind, string> = {
  stove: 'Stoves',
  sink: 'Sinks',
  counter: 'Counters',
  table: 'Tables',
  chair: 'Chairs',
};
export const partOf = (kind: ItemKind): Part =>
  PARTS.find((part) => PART_KINDS[part].includes(kind)) ?? 'kitchen';

/** A kind of item in one style. */
export interface Piece {
  kind: ItemKind;
  set: FurnitureSet;
}
export type PieceId = `${ItemKind}-${FurnitureSet}`;
export const pieceId = ({ kind, set }: Piece): PieceId => `${kind}-${set}`;
const PIECES = new Map<GoodId, Piece>(
  SHOP_KINDS.flatMap((kind) =>
    FURNITURE_SETS.map((set) => [pieceId({ kind, set }), { kind, set }] as const),
  ),
);

export type GoodId = PieceId | 'floor' | 'worker';

/** One thing for sale. */
export interface Good {
  id: GoodId;
  name: string;
  /** Its name where the page already says what kind of thing it is. */
  title: string;
  /** What it is, if it is a piece of furniture. */
  piece?: Piece;
  /** What it is for. */
  text: string;
  /** How many the player has. */
  have: string;
  price: number;
  level: number;
  result: GoodResult;
}

const BLURBS: Record<ItemKind, string> = {
  stove: 'Cooks every dish.',
  counter: 'Holds one dish for serving.',
  table: 'Zombies eat here. Needs a chair.',
  chair: 'A seat beside a table.',
  sink: 'Where dirty plates go.',
};

/** How many of a kind the player has in each style. */
export const ownedOf = (
  items: readonly PlacedItem[],
  kind: ItemKind,
): Record<FurnitureSet, number> => {
  const count = (set: FurnitureSet) =>
    items.filter((item) => item.kind === kind && item.set === set).length;
  return Object.fromEntries(FURNITURE_SETS.map((set) => [set, count(set)])) as Record<
    FurnitureSet,
    number
  >;
};

/** What an item is called: "Midnight table". */
export const pieceName = ({ kind, set }: Piece): string =>
  `${SET_NAMES[set]} ${SHOP[kind].name.toLowerCase()}`;

export function pieceGood(status: ShopStatus, piece: Piece): Good {
  const { kind, set } = piece;
  const option = status.items.find((item) => item.kind === kind);
  if (!option) throw new Error(`The shop does not sell ${kind}`);
  const { price, level, result, owned } = option;
  return {
    id: pieceId(piece),
    name: pieceName(piece),
    title: SET_NAMES[set],
    piece,
    text: BLURBS[kind],
    have: `You have ${owned[set]}`,
    price,
    level,
    result,
  };
}

/** One page of the catalogue: a kind of item in every style. */
export const goodsOf = (status: ShopStatus, kind: ItemKind): Good[] =>
  FURNITURE_SETS.map((set) => pieceGood(status, { kind, set }));

export function floorGood({ expansion, floorSize }: ShopStatus): Good {
  const have = `Yours is ${floorSize}×${floorSize}`;
  if (!expansion)
    return {
      id: 'floor',
      name: 'Bigger floor',
      title: 'Bigger floor',
      text: 'Your floor is as big as it gets.',
      have,
      price: 0,
      level: 0,
      result: 'full',
    };
  const { size, price, level, result } = expansion;
  const name = `Bigger floor ${size}×${size}`;
  return {
    id: 'floor',
    name,
    title: name,
    have,
    price,
    level,
    text: 'Adds a row and a column. Nothing moves.',
    result: result === 'maxSize' ? 'full' : result,
  };
}

export function workerGood({ hire, workers, maxWorkers }: ShopStatus): Good {
  const full = hire.result === 'staffFull';
  return {
    id: 'worker',
    name: 'Worker',
    title: 'Worker',
    text: full
      ? `Your staff is full. ${maxWorkers} is the most you can have.`
      : 'Cooks, serves and clears plates.',
    have: `You have ${workers} of ${maxWorkers}`,
    price: hire.cost,
    level: hire.slotLevel ?? 0,
    result: hire.result === 'staffFull' ? 'full' : hire.result,
  };
}

export function goodOf(status: ShopStatus, id: GoodId): Good {
  if (id === 'floor') return floorGood(status);
  if (id === 'worker') return workerGood(status);
  const piece = PIECES.get(id);
  if (!piece) throw new Error(`The shop does not sell ${id}`);
  return pieceGood(status, piece);
}

/** Whether a bigger floor is on sale, even if there are too few coins for it. */
export const floorOnSale = ({ expansion }: ShopStatus): boolean =>
  expansion !== null && expansion.result !== 'needsLevel';

/** Whether there is a button to buy it: not when it is locked or there is no more of it. */
export const hasPrice = ({ result }: Good): boolean => result !== 'needsLevel' && result !== 'full';
export const verbOf = ({ id }: Good): string => (id === 'worker' ? 'Hire' : 'Buy');

/** What stands under its name. */
export function priceText({ result, level, price }: Good): string {
  if (result === 'full') return 'Full';
  return result === 'needsLevel' ? `Level ${level}` : COIN + formatCoins(price);
}

/** Why it can't be bought, in a button's name. */
function obstacle({ result, level, price }: Good, coins: number): string {
  if (result === 'needsLevel') return `for sale from level ${level}`;
  if (result === 'notEnoughCoins') return `you need ${formatCoins(price - coins)} more coins`;
  if (result === 'noRoom') return 'there is no room on your floor';
  return result === 'full' ? 'nothing more to buy' : '';
}
const withObstacle = (name: string, good: Good, coins: number): string =>
  [name, obstacle(good, coins)].filter(Boolean).join(', ');

export const pickName = (good: Good, coins: number): string =>
  withObstacle(`${good.name}, ${formatCoins(good.price)} coins`, good, coins);
export const buyName = (good: Good, coins: number): string =>
  withObstacle(`${verbOf(good)} ${good.name} for ${formatCoins(good.price)} coins`, good, coins);

// --- What the merchant says ---

export const MERCHANT = 'Mort';
export const SHOP_SIGN = "Mort's Bargains";
export const HELLO = 'Mmm. A customer with a pulse. Look round.';
export const ANYTHING_ELSE = 'Anything else?';
const SOLD = [
  'Sold. No returns. Nobody ever returns.',
  'Sold. It will outlive you.',
  'Sold. Mind your fingers. I miss mine.',
] as const;
export const soldWords = (nth: number): string => SOLD[nth % SOLD.length] ?? SOLD[0];

/** What stops the player from buying it, as the merchant puts it. */
function snag({ result, level, price }: Good, coins: number): string {
  if (result === 'notEnoughCoins') return `You are ${formatCoins(price - coins)} short.`;
  if (result === 'noRoom') return 'No room on your floor.';
  return result === 'needsLevel' ? `For sale from level ${level}.` : '';
}
/** About a thing: `text`, or else what it is for, and what stops the player from buying it. */
export const pitch = (good: Good, coins: number, text = good.text): string =>
  [text, snag(good, coins)].filter(Boolean).join(' ');

const ADVICE: Record<Exclude<BoardReason, 'new' | 'tablesWithoutChairs'>, string> = {
  fewCounters: 'More cooking than counters to put it on.',
  fewStoves: 'More workers than stoves.',
  fewSinks: 'A lot of tables for so few sinks.',
  moreGuests: 'Another table means another guest.',
};
export const boardHeading = ({ reason }: ShopBoard): string =>
  reason === 'new' ? 'New in' : `${MERCHANT} says`;
/** Why the board shows it, or undefined when it is new and speaks for itself. */
export function boardAdvice({ reason, bareTables }: ShopBoard): string | undefined {
  if (reason === 'new') return undefined;
  if (reason !== 'tablesWithoutChairs') return ADVICE[reason];
  return bareTables === 1 ? 'One table has no chair.' : `${bareTables} tables have no chair.`;
}

/** The line at the foot of the staff board. */
export function staffNote(status: ShopStatus): string {
  const good = workerGood(status);
  if (good.result === 'full') return 'Everyone is here';
  return good.result === 'needsLevel'
    ? `Next at level ${good.level}`
    : `Hire one ${COIN}${formatCoins(good.price)}`;
}

/** The notice over the diner after buying. */
export function boughtNotice(status: ShopStatus, id: GoodId): string {
  const { name } = goodOf(status, id);
  if (id === 'floor') return `Your floor is now ${status.floorSize}×${status.floorSize}.`;
  return id === 'worker'
    ? 'Your new worker is at the door.'
    : `${name} bought. Drag it into place.`;
}
