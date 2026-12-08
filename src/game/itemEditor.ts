import type Phaser from 'phaser';
import {
  DIRECTION_NAMES,
  DIRECTIONS,
  isOnFloor,
  neighbor,
  type Direction,
  type Tile,
} from '../sim/grid';
import { canMoveItem, moveItem, turnItem, type PlacedItem } from '../sim/items';
import { itemAt, itemById } from '../sim/occupancy';
import type { GameState } from '../sim/state';
import { FLOOR_DEPTH, TILE_H, TILE_W, tileToWorld, worldToTile, type Point } from './iso';
import { aboveItem } from './furnitureArt';
import { TEX } from './placeholderArt';
import type { View } from './view';

/** Arrows sit this fraction of the way from the item's tile centre toward the neighbour's. */
const ARROW_REACH = 1;
/** Half-size (world px) of an arrow's tap area. */
const ARROW_HIT = { x: 12, y: 9 };
/**
 * How far (world px) above an item's top surface the turn arrow floats: clear of the box's back
 * corner and most of what rises above it (a chair's backrest).
 */
const TURN_ARROW_LIFT = 35;
/** Half-size (world px) of the turn arrow's tap area. */
const TURN_HIT = { x: 12, y: 12 };
/** Drawn above every item. */
export const OVERLAY_DEPTH = 1_000_000;
/** Tint for an item dragged over a tile it can't go on. */
export const BLOCKED_TINT = 0xff5a5a;

/** How each direction's arrow is flipped from the base +col (down-right) arrow. */
const ARROW_FLIP: Record<Direction, { x: boolean; y: boolean }> = {
  colPlus: { x: false, y: false },
  colMinus: { x: true, y: true },
  rowPlus: { x: true, y: false },
  rowMinus: { x: false, y: true },
};

/**
 * Selecting, moving and turning furniture. Tap an item to select it; tap an arrow to nudge it one
 * tile; tap the turn arrow above it to turn it; drag it to slide it, snapping to the grid. Arrows and dragging are the only ways to move an item;
 * tapping anywhere else just changes or clears the selection.
 */
export class ItemEditor {
  /** The tile the player last tapped. */
  selectedTile: Tile | null = null;
  selectedItemId: number | null = null;

  private readonly marker: Phaser.GameObjects.Image;
  private readonly arrows: Record<Direction, Phaser.GameObjects.Image>;
  private readonly turnArrow: Phaser.GameObjects.Image;
  private drag: { itemId: number; tile: Tile } | null = null;

  constructor(
    scene: Phaser.Scene,
    private readonly state: GameState,
    view: View,
  ) {
    this.marker = view
      .world(scene.add.image(0, 0, TEX.tileSelect))
      .setDepth(FLOOR_DEPTH + 1)
      .setVisible(false);
    this.arrows = Object.fromEntries(
      DIRECTION_NAMES.map((dir) => [
        dir,
        view
          .world(scene.add.image(0, 0, TEX.arrow))
          .setFlip(ARROW_FLIP[dir].x, ARROW_FLIP[dir].y)
          .setDepth(OVERLAY_DEPTH)
          .setVisible(false),
      ]),
    ) as Record<Direction, Phaser.GameObjects.Image>;
    this.turnArrow = view
      .world(scene.add.image(0, 0, TEX.turnArrow))
      .setDepth(OVERLAY_DEPTH)
      .setVisible(false);
  }

  /** Where the turn arrow is drawn, or null when nothing is selected or an item is being dragged. */
  turnArrowWorldPos(): Point | null {
    const item = this.selectedItem();
    if (!item || this.drag) return null;
    return aboveItem(tileToWorld(item.tile), item.kind, TURN_ARROW_LIFT);
  }

  /** Where an arrow is drawn, or null if that direction is blocked or nothing is selected. */
  arrowWorldPos(dir: Direction): Point | null {
    const item = this.selectedItem();
    if (!item || this.drag || !canMoveItem(this.state, item.id, neighbor(item.tile, dir))) {
      return null;
    }
    const centre = tileToWorld(item.tile);
    const d = DIRECTIONS[dir];
    return {
      x: centre.x + ((d.col - d.row) * TILE_W * ARROW_REACH) / 2,
      y: centre.y + ((d.col + d.row) * TILE_H * ARROW_REACH) / 2,
    };
  }

  /** The item under a press, if any: pressing on it may start a drag. */
  itemUnder(world: Point): PlacedItem | undefined {
    return itemAt(this.state, worldToTile(world));
  }

  /**
   * Tap rules: the turn arrow turns the selected item; an arrow nudges it; a different item becomes
   * selected; anything else (the selected item again, empty floor, off the floor) clears the item
   * selection.
   */
  tap(world: Point): void {
    const item = this.selectedItem();
    if (item && within(world, this.turnArrowWorldPos(), TURN_HIT)) {
      turnItem(this.state, item.id);
      return;
    }
    const arrow = this.arrowAt(world);
    if (arrow && item) {
      moveItem(this.state, item.id, neighbor(item.tile, arrow));
      return;
    }
    const tile = worldToTile(world);
    if (!isOnFloor(tile, this.state.floorSize)) return this.select(null, null);
    const tapped = itemAt(this.state, tile);
    this.select(tile, tapped && tapped.id !== item?.id ? tapped.id : null);
  }

  /** Slides an item to the tile under the pointer. Nothing is committed until endDrag. */
  dragTo(itemId: number, world: Point): void {
    this.selectedItemId = itemId;
    this.drag = { itemId, tile: worldToTile(world) };
  }

  /** Drops the dragged item: moves it if the tile is free, otherwise it returns to where it was. */
  endDrag(): void {
    if (!this.drag) return;
    const { itemId, tile } = this.drag;
    this.drag = null;
    moveItem(this.state, itemId, tile);
    const item = this.selectedItem();
    if (item) this.select(item.tile, item.id);
  }

  /** Where an item should be drawn right now (its drag position while being dragged). */
  displayTile(item: PlacedItem): Tile {
    return this.drag?.itemId === item.id ? this.drag.tile : item.tile;
  }

  isDragging(item: PlacedItem): boolean {
    return this.drag?.itemId === item.id;
  }

  /** Whether an item is being dragged over a tile it can't be dropped on. */
  isBlocked(item: PlacedItem): boolean {
    return this.drag?.itemId === item.id && !canMoveItem(this.state, item.id, this.drag.tile);
  }

  /** Drops any selection or drag (e.g. when leaving edit mode). */
  clear(): void {
    this.drag = null;
    this.select(null, null);
  }

  /** Updates the marker and arrows. Call once per frame after the sim has moved things. */
  update(): void {
    const item = this.selectedItem();
    const markTile = item ? this.displayTile(item) : this.selectedTile;
    if (markTile) {
      const p = tileToWorld(markTile);
      this.marker
        .setTexture(item && this.isBlocked(item) ? TEX.tileBlocked : TEX.tileSelect)
        .setPosition(p.x, p.y)
        .setVisible(isOnFloor(markTile, this.state.floorSize) || this.drag !== null);
    } else {
      this.marker.setVisible(false);
    }
    for (const dir of DIRECTION_NAMES) place(this.arrows[dir], this.arrowWorldPos(dir));
    place(this.turnArrow, this.turnArrowWorldPos());
  }

  private arrowAt(world: Point): Direction | undefined {
    return DIRECTION_NAMES.find((dir) => within(world, this.arrowWorldPos(dir), ARROW_HIT));
  }

  /** Selects an item, showing its move arrows (e.g. one just bought). */
  selectItem(item: PlacedItem): void {
    this.select(item.tile, item.id);
  }

  private selectedItem(): PlacedItem | undefined {
    return this.selectedItemId === null ? undefined : itemById(this.state, this.selectedItemId);
  }

  private select(tile: Tile | null, itemId: number | null): void {
    this.selectedTile = tile;
    this.selectedItemId = itemId;
  }
}

/** Whether a point is inside the tap area (half-size `hit`) of a control drawn at `pos`. */
function within(world: Point, pos: Point | null, hit: Point): boolean {
  return !!pos && Math.abs(world.x - pos.x) <= hit.x && Math.abs(world.y - pos.y) <= hit.y;
}

/** Shows a control at `pos`, or hides it when there is none. */
function place(image: Phaser.GameObjects.Image, pos: Point | null): void {
  image.setVisible(pos !== null);
  if (pos) image.setPosition(pos.x, pos.y);
}
