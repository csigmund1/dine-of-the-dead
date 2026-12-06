import Phaser from 'phaser';
import type { Direction, Tile } from '../../sim/grid';
import { sendWorker } from '../../sim/workers';
import { clampZoom, fitZoom } from '../camera';
import { depthAt, FLOOR_DEPTH, floorBounds, tileToWorld, type Point } from '../iso';
import { BLOCKED_TINT, ItemEditor, OVERLAY_DEPTH } from '../itemEditor';
import { createPlaceholderArt, itemOriginY, itemTexture, TEX } from '../placeholderArt';
import { syncSprites } from '../spriteSync';
import { walkBob, WORKER_FACING } from '../workerView';
import type { Session } from '../session';
import type { Settings } from '../settings';

const AUTOSAVE_MS = 5000;
/** A pointer that moves further than this (screen px) is a drag, not a tap. */
const DRAG_THRESHOLD = 6;

export class RestaurantScene extends Phaser.Scene {
  private session!: Session;
  private settings!: Settings;
  private debugText: Phaser.GameObjects.Text | undefined;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private readonly itemSprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly workerSprites = new Map<number, Phaser.GameObjects.Image>();
  editor!: ItemEditor;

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
    this.editor = new ItemEditor(this, this.session.state, (obj) => this.worldObject(obj));
    this.syncItems();
    this.setUpInput();
    this.setUpAutosave();
  }

  update(_time: number, delta: number): void {
    this.session.update(delta);
    this.syncItems();
    this.syncWorkers();
    this.editor.update();
    this.updateDebugText();
  }

  /** Screen position (CSS px relative to the canvas) of a tile's centre. Used by tests. */
  tileToScreen(tile: Tile): Point {
    return this.worldToScreen(tileToWorld(tile));
  }

  /** Screen position of a move arrow, or null if it is hidden. Used by tests. */
  arrowToScreen(dir: Direction): Point | null {
    const p = this.editor.arrowWorldPos(dir);
    return p && this.worldToScreen(p);
  }

  private worldToScreen(p: Point): Point {
    const cam = this.cameras.main;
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

  /** Makes the item sprites match the sim. */
  private syncItems(): void {
    syncSprites(
      this.itemSprites,
      this.session.state.items,
      (item) =>
        this.worldObject(this.add.image(0, 0, itemTexture(item.kind))).setOrigin(
          0.5,
          itemOriginY(item.kind),
        ),
      (sprite, item) => {
        const foot = tileToWorld(this.editor.displayTile(item));
        const dragging = this.editor.isDragging(item);
        // A dragged item floats above everything so it is never hidden by what it passes over.
        sprite
          .setPosition(foot.x, foot.y)
          .setDepth(dragging ? OVERLAY_DEPTH - 1 : depthAt(foot))
          .setAlpha(dragging ? 0.8 : 1);
        if (this.editor.isBlocked(item)) sprite.setTint(BLOCKED_TINT);
        else sprite.clearTint();
      },
    );
  }

  /** Makes the worker sprites match the sim. */
  private syncWorkers(): void {
    syncSprites(
      this.workerSprites,
      this.session.state.workers,
      () => this.worldObject(this.add.image(0, 0, TEX.workerFront)).setOrigin(0.5, 1),
      (sprite, worker) => {
        const foot = tileToWorld(worker.pos);
        const facing = WORKER_FACING[worker.facing];
        if (sprite.texture.key !== facing.texture) sprite.setTexture(facing.texture);
        sprite
          .setFlipX(facing.flipX)
          .setPosition(foot.x, foot.y - walkBob(worker.pos, worker.path.length > 0))
          .setDepth(depthAt(foot));
      },
    );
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

  /**
   * Pointer rules: a press-and-move on an item drags it; on anything else it pans the camera.
   * A press without moving is a tap, handled by the item editor.
   */
  private setUpInput(): void {
    const main = this.cameras.main;
    let pressedItemId: number | null = null;
    let gesture: 'tap' | 'pan' | 'drag' = 'tap';

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      gesture = 'tap';
      pressedItemId = this.editor.itemUnder(main.getWorldPoint(pointer.x, pointer.y))?.id ?? null;
    });

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      if (gesture === 'tap' && pointer.getDistance() > DRAG_THRESHOLD) {
        gesture = pressedItemId === null ? 'pan' : 'drag';
      }
      if (gesture === 'pan') {
        main.scrollX -= (pointer.x - pointer.prevPosition.x) / main.zoom;
        main.scrollY -= (pointer.y - pointer.prevPosition.y) / main.zoom;
      } else if (gesture === 'drag' && pressedItemId !== null) {
        this.editor.dragTo(pressedItemId, main.getWorldPoint(pointer.x, pointer.y));
      }
    });

    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (gesture === 'drag') this.editor.endDrag();
      else if (gesture === 'tap') this.onTap(main.getWorldPoint(pointer.x, pointer.y));
    });

    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        main.setZoom(clampZoom(main.zoom + (dy > 0 ? -1 : 1)));
      },
    );
  }

  private onTap(world: Point): void {
    const result = this.editor.tap(world);
    // Dev only, until workers pick their own jobs: tapping an empty floor tile sends the worker there.
    const worker = this.session.state.workers[0];
    if (this.settings.dev && worker && result.kind === 'emptyFloor') {
      sendWorker(this.session.state, worker.id, result.tile);
    }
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
    const { selectedTile, selectedItemId } = this.editor;
    const tile = selectedTile ? `${selectedTile.col},${selectedTile.row}` : '-';
    const item = selectedItemId === null ? '-' : `#${selectedItemId}`;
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
