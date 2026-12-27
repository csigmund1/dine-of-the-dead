import type { FurnitureSet, ItemFacing, ItemKind, PlacedItem } from '../sim/items';
import type { Point } from './iso';

/** The packed sprite holding one frame per item kind, set and drawn view from art/final/. */
export const FURNITURE_SPRITE = 'furniture';

/**
 * The drawn view for each facing, named for where the front points: `se` down-right, `sw`
 * down-left, `ne` up-right and `nw` up-left (back views; only kinds that can face that way have
 * them, see facingsOf).
 */
type View = 'se' | 'sw' | 'ne' | 'nw';
const FACING_VIEW: Record<ItemFacing, View> = {
  colPlus: 'se',
  rowPlus: 'sw',
  rowMinus: 'ne',
  colMinus: 'nw',
};

/** The atlas frame for an item; its anchor (the origin) is the tile's foot point. */
export const furnitureFrame = (item: Pick<PlacedItem, 'kind' | 'set' | 'facing'>): string =>
  `${item.kind}-${item.set}-${FACING_VIEW[item.facing]}-0`;

/** The frame that shows an item in the shop: its front, facing down-right. */
export const shopFrame = (kind: ItemKind, set: FurnitureSet): string =>
  furnitureFrame({ kind, set, facing: 'colPlus' });

/** The packed sprite with the chair's backrest alone, for its two back views. */
export const CHAIR_BACK_SPRITE = 'chair-back';

/**
 * The frame to draw again over whoever sits on an item, or null for none: a chair seen from behind
 * has its backrest nearer the viewer than its seat.
 */
export function chairBackFrame({ kind, set, facing }: Pick<PlacedItem, 'kind' | 'set' | 'facing'>) {
  const view = FACING_VIEW[facing];
  return kind === 'chair' && (view === 'ne' || view === 'nw')
    ? `chair-back-${set}-${view}-0`
    : null;
}

/**
 * How far (world px) each item's top surface sits above its foot point: a chair's seat, the top
 * face of the rest. Props, labels and a seated customer go here. A box-shaped item's top is its
 * box's wall height; the chair's is its seat. The make-object skill's box table
 * (.claude/skills/make-object/SKILL.md) records both: change them together.
 */
const ITEM_TOP: Record<ItemKind, number> = {
  stove: 20,
  counter: 18,
  sink: 20,
  table: 18,
  chair: 17,
};

export const itemTopY = (kind: ItemKind): number => ITEM_TOP[kind];

/** The point `gap` world px above an item's top surface, for an item standing at `foot`. */
export const aboveItem = (foot: Point, kind: ItemKind, gap: number): Point => ({
  x: foot.x,
  y: foot.y - itemTopY(kind) - gap,
});
