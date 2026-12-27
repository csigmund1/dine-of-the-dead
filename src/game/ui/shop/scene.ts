import type { FurnitureSet, ItemKind } from '../../../sim/items';
import type { ShopImage } from '../../artUrls';
import type { Art } from '../canvasArt';
import type { Fill } from '../shelf/pixels';
import type { Tags, Touched } from '../tags';
import type { Good, GoodId, ShopStatus } from './goods';
import type { ShopLayout } from './layout';
import type { Sheet, ShopMotion } from './shopMotion';

/** The shop's pictures (art/final/shop) and the game's own that it shows. */
export interface ShopPictures {
  art: Record<ShopImage, Art>;
  coins: Art;
  worker: Art;
  /** Every item in every look, as it stands on the floor facing you. */
  items: Record<FurnitureSet, Record<ItemKind, Art>>;
}

/** What pressing things in the shop does. */
export interface ShopPresses {
  onClose: () => void;
  onOpen: (sheet: Sheet) => void;
  onCatalogue: () => void;
  onBoard: () => void;
  onBack: () => void;
  onPick: (id: GoodId) => void;
  /** Turns the catalogue to another kind of item. */
  onKind: (kind: ItemKind) => void;
  onBuy: (id: GoodId) => void;
}

/** Everything a part of the shop needs to draw itself. */
export interface ShopScene {
  context: CanvasRenderingContext2D;
  fill: Fill;
  /** What can be pressed; it takes no presses while something lies over it. */
  tags: Tags;
  touched: Touched | null;
  layout: ShopLayout;
  status: ShopStatus;
  motion: ShopMotion;
  pictures: ShopPictures;
  /** What is picked in the sheet that lies open. */
  picked: Good | null;
  /** The page the catalogue is open at. */
  kind: ItemKind;
  /** The style picked last, which the board on the wall shows too. */
  set: FurnitureSet;
  /** The plan has something new on it that the player has not looked at. */
  floorIsNew: boolean;
  press: ShopPresses;
  /** A picture that is made once and kept until the window changes; `key` says what is on it. */
  keep: (key: string, make: () => Art) => Art;
}
