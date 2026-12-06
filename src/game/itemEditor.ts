import type Phaser from 'phaser';
import {
  DIRECTION_NAMES,
  DIRECTIONS,
  isOnFloor,
  neighbor,
  type Direction,
  type Tile,
} from '../sim/grid';
import { moveItem, type PlacedItem } from '../sim/items';
import { isTileFree, itemAt } from '../sim/occupancy';
import type { GameState } from '../sim/state';
import { FLOOR_DEPTH, TILE_H, TILE_W, tileToWorld, worldToTile, type Point } from './iso';
import { TEX } from './placeholderArt';

export type TapResult = { kind: 'edited' } | { kind: 'emptyFloor'; tile: Tile };

/** Arrows sit this fraction of the way from the item's tile centre toward the neighbour's. */
const ARROW_REACH = 1;
/** Half-size (world px) of an arrow's tap area. */
const ARROW_HIT = { x: 8, y: 6 };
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
 * Selecting and moving furniture. Tap an item to select it; tap an arrow to nudge it one tile;
 * drag it to slide it, snapping to the grid. Arrows and dragging are the only ways to move an item;
 * tapping anywhere else just changes or clears the selection.
 */
export class ItemEditor {
  /** The tile the player last tapped. */
  selectedTile: Tile | null = null;
  selectedItemId: number | null = null;

  private readonly marker: Phaser.GameObjects.Image;
  private readonly arrows: Record<Direction, Phaser.GameObjects.Image>;
  private drag: { itemId: number; tile: Tile } | null = null;

  constructor(
    scene: Phaser.Scene,
    private readonly state: GameState,
    worldObject: <T extends Phaser.GameObjects.GameObject>(obj: T) => T,
  ) {
    this.marker = worldObject(scene.add.image(0, 0, TEX.tileSelect))
      .setDepth(FLOOR_DEPTH + 1)
      .setVisible(false);
    this.arrows = Object.fromEntries(
      DIRECTION_NAMES.map((dir) => [
        dir,
        worldObject(scene.add.image(0, 0, TEX.arrow))
          .setFlip(ARROW_FLIP[dir].x, ARROW_FLIP[dir].y)
          .setDepth(OVERLAY_DEPTH)
          .setVisible(false),
      ]),
    ) as Record<Direction, Phaser.GameObjects.Image>;
  }

  /** Where an arrow is drawn, or null if that direction is blocked or nothing is selected. */
  arrowWorldPos(dir: Direction): Point | null {
    const item = this.selectedItem();
    if (!item || this.drag || !isTileFree(this.state, neighbor(item.tile, dir), item.id)) {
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
   * Handles a tap and reports what it did. 'emptyFloor' means a free floor tile was tapped while
   * nothing was selected; the editor did nothing else with it, so the caller may use it.
   */
  tap(world: Point): TapResult {
    const arrow = this.arrowAt(world);
    const item = this.selectedItem();
    if (arrow && item) {
      moveItem(this.state, item.id, neighbor(item.tile, arrow));
      return { kind: 'edited' };
    }

    const tile = worldToTile(world);
    if (!isOnFloor(tile, this.state.floorSize)) {
      this.select(null, null);
      return { kind: 'edited' };
    }

    // Tapping a different item selects it. Anything else (the selected item again, or empty floor)
    // clears the item selection; empty floor with nothing selected is left to the caller.
    const tapped = itemAt(this.state, tile);
    if (tapped && tapped.id !== item?.id) {
      this.select(tile, tapped.id);
      return { kind: 'edited' };
    }
    this.select(tile, null);
    return item || tapped ? { kind: 'edited' } : { kind: 'emptyFloor', tile };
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
    return this.drag?.itemId === item.id && !isTileFree(this.state, this.drag.tile, item.id);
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
    for (const dir of DIRECTION_NAMES) {
      const pos = this.arrowWorldPos(dir);
      this.arrows[dir].setVisible(pos !== null);
      if (pos) this.arrows[dir].setPosition(pos.x, pos.y);
    }
  }

  private arrowAt(world: Point): Direction | undefined {
    return DIRECTION_NAMES.find((dir) => {
      const pos = this.arrowWorldPos(dir);
      return (
        pos && Math.abs(world.x - pos.x) <= ARROW_HIT.x && Math.abs(world.y - pos.y) <= ARROW_HIT.y
      );
    });
  }

  private selectedItem(): PlacedItem | undefined {
    if (this.selectedItemId === null) return undefined;
    return this.state.items.find((i) => i.id === this.selectedItemId);
  }

  private select(tile: Tile | null, itemId: number | null): void {
    this.selectedTile = tile;
    this.selectedItemId = itemId;
  }
}
