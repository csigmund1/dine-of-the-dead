import Phaser from 'phaser';
import { isOnFloor, type Tile } from '../../sim/grid';
import { itemAt, moveItem } from '../../sim/items';
import { clampZoom, fitZoom } from '../camera';
import { depthAt, FLOOR_DEPTH, floorBounds, tileToWorld, worldToTile, type Point } from '../iso';
import { createPlaceholderArt, itemOriginY, itemTexture, TEX } from '../placeholderArt';
import type { Session } from '../session';
import type { Settings } from '../settings';

const AUTOSAVE_MS = 5000;
/** A pointer that moves further than this (screen px) is a drag, not a tap. */
const DRAG_THRESHOLD = 6;

export class RestaurantScene extends Phaser.Scene {
  private session!: Session;
  private settings!: Settings;
  private debugText: Phaser.GameObjects.Text | undefined;
  private selectMarker!: Phaser.GameObjects.Image;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private dragging = false;
  private readonly itemSprites = new Map<number, Phaser.GameObjects.Image>();

  /** The tile the player last tapped. UI state only; not saved. */
  selectedTile: Tile | null = null;
  /** The item picked up for moving, if any. The next tap on a free tile moves it there. */
  selectedItemId: number | null = null;

  constructor() {
    super('Restaurant');
  }

  init(data: { session: Session; settings: Settings }): void {
    this.session = data.session;
    this.settings = data.settings;
  }

  create(): void {
    createPlaceholderArt(this);
    this.setUpCameras();
    this.drawFloor();
    this.selectMarker = this.worldObject(this.add.image(0, 0, TEX.tileSelect))
      .setDepth(FLOOR_DEPTH + 1)
      .setVisible(false);
    this.syncItems();
    this.setUpInput();
    this.setUpAutosave();
  }

  update(_time: number, delta: number): void {
    this.session.update(delta);
    this.syncItems();
    this.updateDebugText();
  }

  /** Screen position (CSS px relative to the canvas) of a tile's centre. Used by tests. */
  tileToScreen(tile: Tile): Point {
    const cam = this.cameras.main;
    const p = tileToWorld(tile);
    return {
      x: (p.x - cam.worldView.x) * cam.zoom,
      y: (p.y - cam.worldView.y) * cam.zoom,
    };
  }

  /** Marks an object as part of the zoomed world, so the screen-space UI camera skips it. */
  private worldObject<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.uiCamera.ignore(obj);
    return obj;
  }

  private drawFloor(): void {
    const floor = this.worldObject(this.add.layer()).setDepth(FLOOR_DEPTH);
    const size = this.session.state.floorSize;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const { x, y } = tileToWorld({ col, row });
        floor.add(this.add.image(x, y, (col + row) % 2 === 0 ? TEX.floorA : TEX.floorB));
      }
    }
  }

  /** Makes the item sprites match the sim: creates, moves and removes them as needed. */
  private syncItems(): void {
    const seen = new Set<number>();
    for (const item of this.session.state.items) {
      seen.add(item.id);
      let sprite = this.itemSprites.get(item.id);
      if (!sprite) {
        sprite = this.worldObject(this.add.image(0, 0, itemTexture(item.kind)));
        sprite.setOrigin(0.5, itemOriginY(item.kind));
        this.itemSprites.set(item.id, sprite);
      }
      const foot = tileToWorld(item.tile);
      sprite.setPosition(foot.x, foot.y).setDepth(depthAt(foot));
    }
    for (const [id, sprite] of this.itemSprites) {
      if (!seen.has(id)) {
        sprite.destroy();
        this.itemSprites.delete(id);
      }
    }
  }

  /** Draw depth of an item's sprite. Used by tests. */
  itemDepth(id: number): number | undefined {
    return this.itemSprites.get(id)?.depth;
  }

  private setUpCameras(): void {
    const main = this.cameras.main;
    main.setRoundPixels(true);
    // A second, unzoomed camera draws screen-space UI; world objects are hidden from it.
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);

    if (this.settings.dev) {
      this.debugText = this.add.text(8, 8, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#8fd16a',
      });
      main.ignore(this.debugText);
    }

    const fit = (): void => {
      const { width, height } = this.scale;
      this.uiCamera.setSize(width, height);
      const bounds = floorBounds(this.session.state.floorSize);
      main.setZoom(fitZoom({ width, height }, bounds));
      main.centerOn(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    };
    fit();
    this.scale.on(Phaser.Scale.Events.RESIZE, fit);
  }

  private setUpInput(): void {
    const main = this.cameras.main;

    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.dragging = false;
    });

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      if (!this.dragging && pointer.getDistance() > DRAG_THRESHOLD) this.dragging = true;
      if (this.dragging) {
        main.scrollX -= (pointer.x - pointer.prevPosition.x) / main.zoom;
        main.scrollY -= (pointer.y - pointer.prevPosition.y) / main.zoom;
      }
    });

    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (this.dragging) return;
      const world = main.getWorldPoint(pointer.x, pointer.y);
      this.handleTap(worldToTile(world));
    });

    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        main.setZoom(clampZoom(main.zoom + (dy > 0 ? -1 : 1)));
      },
    );
  }

  /**
   * Tap rules: tap an item to pick it up; tap a free tile to put it down there; tap another
   * item to pick that one up instead; tap off the floor to cancel.
   */
  private handleTap(tile: Tile): void {
    const state = this.session.state;
    if (!isOnFloor(tile, state.floorSize)) {
      this.select(null, null);
      return;
    }
    if (this.selectedItemId !== null && moveItem(state, this.selectedItemId, tile)) {
      this.select(tile, null);
      return;
    }
    this.select(tile, itemAt(state, tile)?.id ?? null);
  }

  private select(tile: Tile | null, itemId: number | null): void {
    this.selectedTile = tile;
    this.selectedItemId = itemId;
    if (!tile) {
      this.selectMarker.setVisible(false);
      return;
    }
    const { x, y } = tileToWorld(tile);
    this.selectMarker.setPosition(x, y).setVisible(true);
  }

  private setUpAutosave(): void {
    const save = (): void => this.session.save(Date.now());
    this.time.addEvent({ delay: AUTOSAVE_MS, loop: true, callback: save });
    const onHidden = (): void => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', save);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', save);
    });
  }

  private updateDebugText(): void {
    if (!this.debugText) return;
    const { simTimeMs, coins, xp, brains } = this.session.state;
    const tile = this.selectedTile ? `${this.selectedTile.col},${this.selectedTile.row}` : '-';
    const item = this.selectedItemId === null ? '-' : `#${this.selectedItemId}`;
    this.debugText.setText(
      [
        `sim time  ${(simTimeMs / 1000).toFixed(1)}s`,
        `speed     ${this.session.clock.timeScale}x`,
        `coins ${coins}  xp ${xp}  brains ${brains}`,
        `tile      ${tile}   item ${item}`,
      ].join('\n'),
    );
  }
}
