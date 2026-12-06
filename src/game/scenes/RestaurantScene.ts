import Phaser from 'phaser';
import { isOnFloor, type Tile } from '../../sim/grid';
import { clampZoom, fitZoom } from '../camera';
import { floorBounds, tileToWorld, worldToTile, type Point } from '../iso';
import { createPlaceholderArt, TEX } from '../placeholderArt';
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

  /** The tile the player last tapped. UI state only; not saved. */
  selectedTile: Tile | null = null;

  constructor() {
    super('Restaurant');
  }

  init(data: { session: Session; settings: Settings }): void {
    this.session = data.session;
    this.settings = data.settings;
  }

  create(): void {
    createPlaceholderArt(this);
    const world = this.add.layer();
    this.drawFloor(world);
    this.selectMarker = this.add.image(0, 0, TEX.tileSelect).setVisible(false);
    world.add(this.selectMarker);

    this.setUpCameras(world);
    this.setUpInput();
    this.setUpAutosave();
  }

  update(_time: number, delta: number): void {
    this.session.update(delta);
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

  private drawFloor(world: Phaser.GameObjects.Layer): void {
    const size = this.session.state.floorSize;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const { x, y } = tileToWorld({ col, row });
        world.add(this.add.image(x, y, (col + row) % 2 === 0 ? TEX.floorA : TEX.floorB));
      }
    }
  }

  private setUpCameras(world: Phaser.GameObjects.Layer): void {
    const main = this.cameras.main;
    main.setRoundPixels(true);
    // A second, unzoomed camera draws screen-space UI; each camera ignores the other's objects.
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.ignore(world);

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
      this.selectTile(worldToTile(world));
    });

    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        main.setZoom(clampZoom(main.zoom + (dy > 0 ? -1 : 1)));
      },
    );
  }

  private selectTile(tile: Tile): void {
    if (!isOnFloor(tile, this.session.state.floorSize)) {
      this.selectedTile = null;
      this.selectMarker.setVisible(false);
      return;
    }
    this.selectedTile = tile;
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
    this.debugText.setText(
      [
        `sim time  ${(simTimeMs / 1000).toFixed(1)}s`,
        `speed     ${this.session.clock.timeScale}x`,
        `coins ${coins}  xp ${xp}  brains ${brains}`,
        `tile      ${tile}`,
      ].join('\n'),
    );
  }
}
