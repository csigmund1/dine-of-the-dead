import type Phaser from 'phaser';
import { DOOR_TILE, sameTile } from '../sim/grid';
import {
  GROUND_MARGIN,
  GROUND_SPRITE,
  groundFrame,
  groundTiles,
  wallDepth,
  wallSegments,
} from './backdrop';
import { FLOOR_DEPTH, floorBounds, tileToWorld } from './iso';
import { TEX } from './placeholderArt';
import { lookOf } from './spriteSync';
import type { View } from './view';

/**
 * Draws what doesn't move: the ground round the diner (backdrop.ts), the floor tiles and the back
 * walls. Redrawn only when the floor grows.
 */
export class BackdropView {
  /** The ground (grass, the street), stamped once into one texture. */
  private ground: Phaser.GameObjects.RenderTexture | undefined;
  private floor: Phaser.GameObjects.Layer | undefined;
  private walls: Phaser.GameObjects.Image[] = [];
  private drawnSize = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
  ) {}

  /** Redraws for a new floor size; returns whether it did (the floor grew). */
  sync(floorSize: number): boolean {
    if (floorSize === this.drawnSize) return false;
    this.drawnSize = floorSize;
    this.drawGround(floorSize);
    this.drawFloor(floorSize);
    this.drawWalls(floorSize);
    return true;
  }

  /** The wall segments drawn (for browser tests): sprite, frame and depth, in wallSegments order. */
  wallLooks() {
    return this.walls.map((wall) => ({ ...lookOf(wall), depth: wall.depth }));
  }

  private drawGround(size: number): void {
    this.ground?.destroy();
    const { x, y, width, height } = floorBounds(size, GROUND_MARGIN);
    const ground = this.scene.add.renderTexture(x, y, width, height).setOrigin(0, 0);
    this.ground = this.view.world(ground).setDepth(FLOOR_DEPTH - 1);
    for (const tile of groundTiles(size)) {
      const centre = tileToWorld(tile);
      ground.stamp(GROUND_SPRITE, groundFrame(tile), centre.x - x, centre.y - y);
    }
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

  private drawWalls(size: number): void {
    for (const wall of this.walls) wall.destroy();
    this.walls = wallSegments(size).map(({ tile, sprite, frame }) => {
      const { x, y } = tileToWorld(tile);
      return this.view.world(this.scene.add.image(x, y, sprite, frame)).setDepth(wallDepth(tile));
    });
  }
}
