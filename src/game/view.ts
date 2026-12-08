import Phaser from 'phaser';
import type { Tile } from '../sim/grid';
import { clampZoom, fitZoom } from './camera';
import { floorBounds, tileToWorld, type Point } from './iso';

/**
 * The scene's two cameras and the conversions between them. The main camera shows the zoomed,
 * pannable world; a second unzoomed camera draws screen-space UI (labels, bars, debug text).
 * Every display object is registered as one or the other so each camera skips the rest.
 */
export class View {
  private readonly main: Phaser.Cameras.Scene2D.Camera;
  private readonly ui: Phaser.Cameras.Scene2D.Camera;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly floorSize: () => number,
  ) {
    this.main = scene.cameras.main.setRoundPixels(true);
    this.ui = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height);
    this.fit();
    scene.scale.on(Phaser.Scale.Events.RESIZE, () => this.fit());
  }

  /** Registers a world object (hidden from the UI camera). */
  world<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.ui.ignore(obj);
    return obj;
  }

  /** Registers a screen-space object (hidden from the world camera). */
  screen<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.main.ignore(obj);
    return obj;
  }

  /** Screen position (CSS px relative to the canvas) of a world point. */
  worldToScreen(p: Point): Point {
    const v = this.main.worldView;
    return { x: (p.x - v.x) * this.main.zoom, y: (p.y - v.y) * this.main.zoom };
  }

  tileToScreen(tile: Tile): Point {
    return this.worldToScreen(tileToWorld(tile));
  }

  screenToWorld(x: number, y: number): Point {
    return this.main.getWorldPoint(x, y);
  }

  /** Moves the world by a screen-space distance (drag to pan). */
  pan(dx: number, dy: number): void {
    this.main.scrollX -= dx / this.main.zoom;
    this.main.scrollY -= dy / this.main.zoom;
  }

  /** Steps the zoom in (+1) or out (-1), always to a whole number. */
  zoomBy(step: number): void {
    this.main.setZoom(clampZoom(this.main.zoom + step));
  }

  /** Zooms to fit the floor and centres it (on start, on resize and when the floor grows). */
  fit(): void {
    const { width, height } = this.scene.scale;
    this.ui.setSize(width, height);
    const bounds = floorBounds(this.floorSize());
    this.main.setZoom(fitZoom({ width, height }, bounds));
    this.main.centerOn(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  }
}
