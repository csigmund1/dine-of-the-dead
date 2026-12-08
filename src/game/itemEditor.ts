import type Phaser from 'phaser';
import { isOnFloor, type Tile, type TurnWay } from '../sim/grid';
import { canMoveItem, moveItem, turnCheck, turnItem, type PlacedItem } from '../sim/items';
import { itemAt, itemById } from '../sim/occupancy';
import type { GameState } from '../sim/state';
import { FLOOR_DEPTH, tileToWorld, worldToTile, type Point } from './iso';
import { arcPoint, type TurnSide } from './pixels';
import { TEX, TURN_ARC_WORLD, turnArrowOrigin } from './placeholderArt';
import type { View } from './view';

/** Drawn above every item. */
export const OVERLAY_DEPTH = 1_000_000;
/** Tint for an item dragged over a tile it can't go on. */
export const BLOCKED_TINT = 0xff5a5a;

/**
 * The two turn arrows round an item's foot: the left one sweeps from the front round to the left
 * (turning the item clockwise as seen from above), the right one round to the right. `sign` is
 * which side of the foot point it is drawn on.
 */
const TURN_ARROWS: Record<TurnSide, { way: TurnWay; texture: string; sign: 1 | -1 }> = {
  left: { way: 'clockwise', texture: TEX.turnLeft, sign: -1 },
  right: { way: 'counterclockwise', texture: TEX.turnRight, sign: 1 },
};
const TURN_SIDES = Object.keys(TURN_ARROWS) as TurnSide[];

/**
 * A turn arrow's tap area, in units of the arc's radii (1 is on the arc): a band round it, so taps
 * on the item's own tile still select or deselect it.
 */
const TURN_HIT_BAND = { inner: 0.75, outer: 1.6, above: 0.8 };
/** The point on its arc (degrees, screen y down) given for a turn arrow, e.g. for tests to tap. */
const TURN_ARROW_MID = 40;

/**
 * Selecting, moving and turning furniture. Tap an item to select it; drag it to move it, snapping
 * to the grid; tap one of the curved arrows round its foot to turn it a quarter turn (an arrow
 * shows only where the item has a drawn facing). Tapping anywhere else just changes or clears the
 * selection.
 */
export class ItemEditor {
  /** The tile the player last tapped. */
  selectedTile: Tile | null = null;
  selectedItemId: number | null = null;

  private readonly marker: Phaser.GameObjects.Image;
  private readonly turnArrows: Record<TurnSide, Phaser.GameObjects.Image>;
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
    this.turnArrows = Object.fromEntries(
      TURN_SIDES.map((side) => {
        const origin = turnArrowOrigin(side);
        const image = scene.add.image(0, 0, TURN_ARROWS[side].texture);
        return [
          side,
          view.world(image).setOrigin(origin.x, origin.y).setDepth(OVERLAY_DEPTH).setVisible(false),
        ];
      }),
    ) as Record<TurnSide, Phaser.GameObjects.Image>;
  }

  /**
   * The foot point a turn arrow curves round, or null when it is hidden: nothing selected, an item
   * being dragged, or no drawn facing that way.
   */
  private turnArrowPivot(side: TurnSide, item = this.selectedItem()): Point | null {
    if (!item || this.drag) return null;
    if (turnCheck(this.state, item.id, TURN_ARROWS[side].way).result !== 'ok') return null;
    return tileToWorld(item.tile);
  }

  /** A point on a turn arrow (world px), or null when it is hidden. */
  turnArrowWorldPos(side: TurnSide): Point | null {
    const pivot = this.turnArrowPivot(side);
    if (!pivot) return null;
    const p = arcPoint(TURN_ARROW_MID, TURN_ARC_WORLD);
    return { x: pivot.x + TURN_ARROWS[side].sign * p.x, y: pivot.y + p.y };
  }

  /** The turn arrow under a tap, if any. */
  private turnArrowAt(world: Point, item: PlacedItem): TurnSide | undefined {
    return TURN_SIDES.find((side) => {
      const pivot = this.turnArrowPivot(side, item);
      if (!pivot) return false;
      const x = (TURN_ARROWS[side].sign * (world.x - pivot.x)) / TURN_ARC_WORLD.rx;
      const y = (world.y - pivot.y) / TURN_ARC_WORLD.ry;
      const r = Math.hypot(x, y);
      return (
        x > 0 && r >= TURN_HIT_BAND.inner && r <= TURN_HIT_BAND.outer && y >= -TURN_HIT_BAND.above
      );
    });
  }

  /** The item under a press, if any: pressing on it may start a drag. */
  itemUnder(world: Point): PlacedItem | undefined {
    return itemAt(this.state, worldToTile(world));
  }

  /**
   * Tap rules: a turn arrow turns the selected item; a different item becomes selected; anything
   * else (the selected item again, empty floor, off the floor) clears the item selection.
   */
  tap(world: Point): void {
    const item = this.selectedItem();
    const turn = item && this.turnArrowAt(world, item);
    if (item && turn) {
      turnItem(this.state, item.id, TURN_ARROWS[turn].way);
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

  /** Updates the marker and turn arrows. Call once per frame after the sim has moved things. */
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
    for (const side of TURN_SIDES) place(this.turnArrows[side], this.turnArrowPivot(side, item));
  }

  /** Selects an item, showing its turn arrows (e.g. one just bought). */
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

/** Shows a control at `pos`, or hides it when there is none. */
function place(image: Phaser.GameObjects.Image, pos: Point | null): void {
  image.setVisible(pos !== null);
  if (pos) image.setPosition(pos.x, pos.y);
}
