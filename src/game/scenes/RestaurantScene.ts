import Phaser from 'phaser';
import { DOOR_TILE, sameTile, type Direction, type Tile } from '../../sim/grid';
import type { PlacedItem } from '../../sim/items';
import { canTakeOrder, cookOptions, startCooking } from '../../sim/kitchen';
import { gainXp, grantCoins, type SimEvent } from '../../sim/ledger';
import { xpForLevel, xpToNextLevel } from '../../sim/levels';
import { itemAt } from '../../sim/occupancy';
import { buyItem, expandFloor, expansionOption, shopOptions } from '../../sim/shop';
import type { Walker } from '../../sim/walking';
import { hireCheck, hireCost, hireWorker, nextSlotLevel, sendWorker } from '../../sim/workers';
import { startAutosave } from '../autosave';
import { depthAt, FLOOR_DEPTH, TILE_W, tileToWorld, worldToTile, type Point } from '../iso';
import { BLOCKED_TINT, ItemEditor, OVERLAY_DEPTH } from '../itemEditor';
import { createPlaceholderArt, DOOR, itemOriginY, itemTexture, TEX } from '../placeholderArt';
import type { Session } from '../session';
import type { Settings } from '../settings';
import { setTextureIfChanged, syncSprites } from '../spriteSync';
import { StatusOverlay } from '../statusOverlay';
import { Hud, type DevActions } from '../ui/hud';
import { View } from '../view';
import { walkerFoot, WORKER_FACING, ZOMBIE_FACING, type FacingSprite } from '../walkerView';

/** A pointer that moves further than this (screen px) is a drag, not a tap. */
const DRAG_THRESHOLD = 6;
/** Dev mode: what the "+coins" cheat gives. */
const CHEAT_COINS = 100;

export class RestaurantScene extends Phaser.Scene {
  private session!: Session;
  private settings!: Settings;
  private view!: View;
  private hud!: Hud;
  private overlay!: StatusOverlay;
  private debugText: Phaser.GameObjects.Text | undefined;
  private floor: Phaser.GameObjects.Layer | undefined;
  /** The floor size the floor layer was drawn for; it is redrawn when the floor grows. */
  private drawnFloorSize = 0;
  private readonly itemSprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly workerSprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly customerSprites = new Map<number, Phaser.GameObjects.Image>();
  /** Play mode: tapping a station opens the cook menu. Edit mode: tapping/dragging moves furniture. */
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
    this.editor = new ItemEditor(this, this.session.state, this.view);
    this.overlay = new StatusOverlay(this, this.view);
    this.hud = new Hud(document.body, {
      onToggleEdit: () => this.setEditMode(!this.editMode),
      onHire: () => hireWorker(this.session.state),
      onShop: () => this.openShop(),
      ...(this.settings.dev ? { dev: this.devCheats() } : {}),
    });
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
    const events = this.session.update(delta);
    if (state.floorSize !== this.drawnFloorSize) {
      this.drawFloor();
      this.view.fit(); // the floor grew: zoom out to show all of it
    }
    this.syncItems();
    this.syncWalkers(this.workerSprites, state.workers, WORKER_FACING);
    this.syncWalkers(this.customerSprites, state.customers, ZOMBIE_FACING);
    this.editor.update();
    this.overlay.update(state, (item) => this.itemFoot(item), events);
    this.updateHud(events);
    this.updateDebugText();
  }

  private updateHud(events: readonly SimEvent[]): void {
    const state = this.session.state;
    const level = state.level;
    this.hud.setStats({
      coins: state.coins,
      level,
      xp: state.xp,
      nextLevelXp: xpForLevel(level + 1),
      brains: state.brains,
    });
    this.hud.setHire(hireCheck(state), hireCost(state), nextSlotLevel(state));
    for (const event of events) {
      if (event.kind === 'levelUp') this.hud.showLevelUp(event.level, event.unlocks);
    }
  }

  /** The level-up cheat only adds XP; the next tick grants the level like any other. */
  private devCheats(): DevActions {
    const state = this.session.state;
    return {
      onAddCoins: () => grantCoins(state, CHEAT_COINS),
      onLevelUp: () => gainXp(state, xpToNextLevel(state)),
    };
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
    this.floor?.destroy();
    const floor = this.view.world(this.add.layer()).setDepth(FLOOR_DEPTH);
    this.floor = floor;
    const size = this.session.state.floorSize;
    this.drawnFloorSize = size;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const { x, y } = tileToWorld({ col, row });
        const checker = (col + row) % 2 === 0 ? TEX.floorA : TEX.floorB;
        const texture = sameTile({ col, row }, DOOR_TILE) ? TEX.doorMat : checker;
        floor.add(this.add.image(x, y, texture));
      }
    }
    // The doorway stands in the back-left wall, centred on the door tile's back-left edge.
    const door = tileToWorld(DOOR_TILE);
    const edgeStart = door.x - TILE_W / 2 + (TILE_W / 2 - DOOR.width) / 2;
    floor.add(this.add.image(edgeStart, door.y - 1, TEX.door).setOrigin(0, 1));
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

  /** Workers and customers: turned to face where they walk, drawn in front of what they stand on. */
  private syncWalkers<W extends Walker & { id: number }>(
    sprites: Map<number, Phaser.GameObjects.Image>,
    walkers: readonly W[],
    facings: Record<Direction, FacingSprite>,
  ): void {
    syncSprites(
      sprites,
      walkers,
      (w) => this.view.world(this.add.image(0, 0, facings[w.facing].texture)).setOrigin(0.5, 1),
      (sprite, walker) => {
        const foot = walkerFoot(this.session.state, walker);
        const facing = facings[walker.facing];
        setTextureIfChanged(sprite, facing.texture);
        sprite
          .setFlipX(facing.flipX)
          .setPosition(foot.x, foot.y)
          // Just in front of the tile's own depth, so anyone on an item (a chair) draws over it.
          .setDepth(depthAt(tileToWorld(walker.pos)) + 0.25);
      },
    );
  }

  private updateDebugText(): void {
    if (!this.debugText) return;
    const { simTimeMs, customers, nextArrivalMs } = this.session.state;
    const nextIn = Math.max(0, (nextArrivalMs - simTimeMs) / 1000).toFixed(0);
    const { selectedTile, selectedItemId } = this.editor;
    const tile = selectedTile ? `${selectedTile.col},${selectedTile.row}` : '-';
    const item = selectedItemId === null ? '-' : `#${selectedItemId}`;
    this.debugText.setText(
      [
        `sim time  ${(simTimeMs / 1000).toFixed(1)}s`,
        `speed     ${this.session.clock.timeScale}x`,
        `zombies   ${customers.length}  next in ${nextIn}s`,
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

  /** A bought item lands on a free tile, selected in edit mode so the player can move it. */
  private openShop(): void {
    const state = this.session.state;
    this.hud.openShop(
      expansionOption(state),
      shopOptions(state),
      () => expandFloor(state),
      (kind) => {
        const item = buyItem(state, kind);
        if (typeof item === 'string') return; // the menu only offers what can be bought
        this.setEditMode(true);
        this.editor.selectItem(item);
      },
    );
  }

  private openCookMenu(station: PlacedItem): void {
    const state = this.session.state;
    const { cookMs } = this.settings;
    this.hud.openCookMenu(cookOptions(state, station.id, cookMs), (id) => {
      startCooking(state, station.id, id, cookMs);
    });
  }
}
