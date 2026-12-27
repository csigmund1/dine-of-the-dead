import type { FurnitureSet, ItemKind } from './items';

/** Prices and level requirements for what the player can buy. Numbers are tunable (docs/design.md). */

/** Each kind of item's name, what it costs in the shop, and the level it can first be bought at. */
export const SHOP: Record<ItemKind, { name: string; price: number; level: number }> = {
  counter: { name: 'Counter', price: 80, level: 1 },
  table: { name: 'Table', price: 60, level: 1 },
  chair: { name: 'Chair', price: 20, level: 1 },
  stove: { name: 'Stove', price: 150, level: 2 },
  sink: { name: 'Sink', price: 100, level: 3 },
};

/** What the shop calls each look. Every one costs the same and is for sale from the same level. */
export const SET_NAMES: Record<FurnitureSet, string> = {
  grimy: 'Grimy',
  highclass: 'High-class',
  midnight: 'Midnight',
  retro: 'Retro diner',
};

/** The order items are listed in the shop. */
export const SHOP_KINDS = Object.keys(SHOP) as ItemKind[];

/**
 * Each floor expansion adds one row and one column at the far edges, so nothing placed moves and
 * the door stays on its wall. Listed in order: the floor size it gives, its price and its level.
 */
export const EXPANSIONS = [
  { size: 7, price: 300, level: 3 },
  { size: 8, price: 800, level: 5 },
  { size: 9, price: 2000, level: 7 },
  { size: 10, price: 5000, level: 9 },
] as const;

export type Expansion = (typeof EXPANSIONS)[number];
