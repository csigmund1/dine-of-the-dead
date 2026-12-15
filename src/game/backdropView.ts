import type Phaser from 'phaser';
import { DOOR_TILE, sameTile } from '../sim/grid';
import {
  GROUND_MARGIN,
  GROUND_SPRITE,
  groundFrame,
  groundTiles,
  wallSegments,
  type Prop,
} from './backdrop';
import { acrossTheRoad, backdropProps } from './graveyard';
import { FLOOR_DEPTH, floorBounds, tileToWorld, type Point } from './iso';
import { TEX } from './placeholderArt';
import { lookOf } from './spriteSync';
import type { View } from './view';

/**
 * Draws what doesn't move: the ground round the diner (backdrop.ts) with everything across the
 * road (graveyard.ts) drawn into it, the floor tiles, the back walls and the trees by the diner.
 * Redrawn only when the floor grows.
 */
export class BackdropView {
  /** The ground (grass, the street), stamped once into one texture. */
  private ground: Phaser.GameObjects.RenderTexture | undefined;
  private floor: Phaser.GameObjects.Layer | undefined;
  /** The walls and the trees by the diner: drawn standing, not into the ground. */
  private standing: Phaser.GameObjects.Image[] = [];
  private drawnSize = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
  ) {}

  /** Redraws for a new floor size; returns whether it did (the floor grew). */
  sync(floorSize: number): boolean {
    if (floorSize === this.drawnSize) return false;
    this.drawnSize = floorSize;
    const props = backdropProps(floorSize);
    this.drawGround(floorSize, props.filter(acrossTheRoad));
    this.drawFloor(floorSize);
    this.drawStanding([
      ...wallSegments(floorSize),
      ...props.filter((prop) => !acrossTheRoad(prop)),
    ]);
    return true;
  }

  /** What is drawn standing (for browser tests), walls first: sprite, frame and depth. */
  standingLooks() {
    return this.standing.map((image) => ({ ...lookOf(image), depth: image.depth }));
  }

  /** The ground tiles, then `props` back to front on top, stamped once into one texture. */
  private drawGround(size: number, props: Prop[]): void {
    this.ground?.destroy();
    const { x, y, width, height } = floorBounds(size, GROUND_MARGIN);
    const ground = this.scene.add.renderTexture(x, y, width, height).setOrigin(0, 0);
    this.ground = this.view.world(ground).setDepth(FLOOR_DEPTH - 1);
    /** Stamps a frame by its anchor (the frame's pivot), as an image would be drawn. */
    const stamp = (sprite: string, frame: string, at: Point): void => {
      const { pivotX, pivotY } = this.scene.textures.getFrame(sprite, frame);
      ground.stamp(sprite, frame, at.x - x, at.y - y, { originX: pivotX, originY: pivotY });
    };
    for (const tile of groundTiles(size))
      stamp(GROUND_SPRITE, groundFrame(tile), tileToWorld(tile));
    const backToFront = [...props].sort((a, b) => a.depth - b.depth);
    for (const { sprite, frame, foot } of backToFront) stamp(sprite, frame, foot);
    ground.render();
  }

  private drawFloor(size: number): void {
    this.floor?.destroy();
    const floor = this.view.world(this.scene.add.layer()).setDepth(FLOOR_DEPTH);
    this.floor = floor;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const { x, y } = tileToWorld({ col, row });
        const checker = (col + row) % 2 === 0 ? TEX.floorA : TEX.floorB;
        const texture = sameTile({ col, row }, DOOR_TILE) ? TEX.doorMat : checker;
        floor.add(this.scene.add.image(x, y, texture));
      }
    }
  }

  /** Walls and props, sorted by depth with the furniture and everyone walking about. */
  private drawStanding(props: Prop[]): void {
    for (const image of this.standing) image.destroy();
    this.standing = props.map(({ sprite, frame, foot, depth }) =>
      this.view.world(this.scene.add.image(foot.x, foot.y, sprite, frame)).setDepth(depth),
    );
  }
}
