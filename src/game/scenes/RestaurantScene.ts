import Phaser from 'phaser';
import type { Direction, Tile } from '../../sim/grid';
import type { PlacedItem } from '../../sim/items';
import { canTakeOrder, cookOptions, startCooking } from '../../sim/kitchen';
import { itemAt } from '../../sim/occupancy';
import { sendWorker } from '../../sim/workers';
import { startAutosave } from '../autosave';
import { depthAt, FLOOR_DEPTH, tileToWorld, worldToTile, type Point } from '../iso';
import { BLOCKED_TINT, ItemEditor, OVERLAY_DEPTH } from '../itemEditor';
import { createPlaceholderArt, itemOriginY, itemTexture, TEX } from '../placeholderArt';
import type { Session } from '../session';
import type { Settings } from '../settings';
import { syncSprites } from '../spriteSync';
import { StatusOverlay } from '../statusOverlay';
import { Hud } from '../ui/hud';
import { View } from '../view';
import { WORKER_FACING, workerFoot } from '../workerView';

/** A pointer that moves further than this (screen px) is a drag, not a tap. */
const DRAG_THRESHOLD = 6;

export class RestaurantScene extends Phaser.Scene {
  private session!: Session;
  private settings!: Settings;
  private view!: View;
  private hud!: Hud;
  private overlay!: StatusOverlay;
  private debugText: Phaser.GameObjects.Text | undefined;
  private readonly itemSprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly workerSprites = new Map<number, Phaser.GameObjects.Image>();
  /** Play mode: tapping a stove opens the cook menu. Edit mode: tapping/dragging moves furniture. */
  private editMode = false;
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
    this.view = new View(this, () => this.session.state.floorSize);
    this.drawFloor();
    this.editor = new ItemEditor(this, this.session.state, this.view);
    this.overlay = new StatusOverlay(this, this.view);
    this.hud = new Hud(document.body, () => this.setEditMode(!this.editMode));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.hud.destroy());
    if (this.settings.dev) {
      this.debugText = this.view.screen(
        this.add.text(8, 8, '', { fontFamily: 'monospace', fontSize: '14px', color: '#8fd16a' }),
      );
    }
    this.setUpInput();
    startAutosave(this, this.session);
  }

  update(_time: number, delta: number): void {
    const state = this.session.state;
    this.session.update(delta);
    this.syncItems();
    this.syncWorkers();
    this.editor.update();
    this.overlay.update(state, (item) => this.itemFoot(item));
    this.hud.setStats(state.coins, state.xp);
    this.updateDebugText();
  }

  // --- Used by browser tests ---

  tileToScreen(tile: Tile): Point {
    return this.view.tileToScreen(tile);
  }

  /** Screen position of a move arrow, or null if it is hidden. */
  arrowToScreen(dir: Direction): Point | null {
    const p = this.editor.arrowWorldPos(dir);
    return p && this.view.worldToScreen(p);
  }

  itemDepth(id: number): number | undefined {
    return this.itemSprites.get(id)?.depth;
  }

  // --- Drawing ---

  private drawFloor(): void {
    const floor = this.view.world(this.add.layer()).setDepth(FLOOR_DEPTH);
    const size = this.session.state.floorSize;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const { x, y } = tileToWorld({ col, row });
        floor.add(this.add.image(x, y, (col + row) % 2 === 0 ? TEX.floorA : TEX.floorB));
      }
    }
  }

  /** Where an item is drawn right now (follows a drag in progress). */
  private itemFoot(item: PlacedItem): Point {
    return tileToWorld(this.editor.displayTile(item));
  }

  private syncItems(): void {
    syncSprites(
      this.itemSprites,
      this.session.state.items,
      (item) =>
        this.view
          .world(this.add.image(0, 0, itemTexture(item.kind)))
          .setOrigin(0.5, itemOriginY(item.kind)),
      (sprite, item) => {
        const foot = this.itemFoot(item);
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

  private syncWorkers(): void {
    syncSprites(
      this.workerSprites,
      this.session.state.workers,
      () => this.view.world(this.add.image(0, 0, TEX.workerFront)).setOrigin(0.5, 1),
      (sprite, worker) => {
        const foot = workerFoot(worker);
        const facing = WORKER_FACING[worker.facing];
        if (sprite.texture.key !== facing.texture) sprite.setTexture(facing.texture);
        sprite
          .setFlipX(facing.flipX)
          .setPosition(foot.x, foot.y)
          .setDepth(depthAt(tileToWorld(worker.pos)));
      },
    );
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

  // --- Input ---

  private setEditMode(on: boolean): void {
    this.editMode = on;
    this.editor.clear();
    this.hud.closeMenu();
    this.hud.setEditMode(on);
  }

  /**
   * Pointer rules: in edit mode a press-and-move on an item drags it; anything else that moves
   * pans the camera. A press without moving is a tap.
   */
  private setUpInput(): void {
    let pressedItemId: number | null = null;
    let gesture: 'tap' | 'pan' | 'drag' = 'tap';
    const worldAt = (p: Phaser.Input.Pointer): Point => this.view.screenToWorld(p.x, p.y);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      gesture = 'tap';
      pressedItemId = this.editMode ? (this.editor.itemUnder(worldAt(pointer))?.id ?? null) : null;
    });

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      if (gesture === 'tap' && pointer.getDistance() > DRAG_THRESHOLD) {
        gesture = pressedItemId === null ? 'pan' : 'drag';
      }
      if (gesture === 'pan') {
        this.view.pan(pointer.x - pointer.prevPosition.x, pointer.y - pointer.prevPosition.y);
      } else if (gesture === 'drag' && pressedItemId !== null) {
        this.editor.dragTo(pressedItemId, worldAt(pointer));
      }
    });

    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (gesture === 'drag') this.editor.endDrag();
      else if (gesture === 'tap') this.onTap(worldAt(pointer));
    });

    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        this.view.zoomBy(dy > 0 ? -1 : 1);
      },
    );
  }

  private onTap(world: Point): void {
    if (this.editMode) {
      this.editor.tap(world);
      return;
    }
    const state = this.session.state;
    const tile = worldToTile(world);
    const item = itemAt(state, tile);
    if (item && canTakeOrder(item)) {
      this.openCookMenu(item);
      return;
    }
    this.hud.closeMenu();
    if (!this.settings.dev || item) return;
    // Dev only: tapping empty floor sends an idle worker there (handy for testing paths).
    const worker = state.workers.find((w) => !w.task);
    if (worker) sendWorker(state, worker.id, tile);
  }

  private openCookMenu(station: PlacedItem): void {
    const state = this.session.state;
    const { cookMs } = this.settings;
    this.hud.openCookMenu(cookOptions(state, station.id, cookMs), (id) => {
      startCooking(state, station.id, id, cookMs);
    });
  }
}
