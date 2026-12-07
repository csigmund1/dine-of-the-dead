import Phaser from 'phaser';
import { DOOR_TILE, sameTile, type Direction, type Tile } from '../../sim/grid';
import type { PlacedItem } from '../../sim/items';
import { cookbook } from '../../sim/cookbook';
import { canTakeOrder, cookOptions, startCooking } from '../../sim/kitchen';
import { gainXp, grantCoins, type SimEvent } from '../../sim/ledger';
import { xpForLevel, xpToNextLevel } from '../../sim/levels';
import { itemAt } from '../../sim/occupancy';
import { buyItem, expandFloor, expansionOption, shopOptions } from '../../sim/shop';
import { hireCheck, hireCost, hireWorker, nextSlotLevel, sendWorker } from '../../sim/workers';
import { startAutosave } from '../autosave';
import { listenForGestures } from '../gestures';
import { depthAt, FLOOR_DEPTH, TILE_W, tileToWorld, worldToTile, type Point } from '../iso';
import { BLOCKED_TINT, ItemEditor, OVERLAY_DEPTH } from '../itemEditor';
import { FURNITURE_SPRITE, furnitureFrame } from '../furnitureArt';
import { createPlaceholderArt, DOOR, TEX } from '../placeholderArt';
import type { Session } from '../session';
import type { Settings } from '../settings';
import { createSpriteAnimations, loadSprites } from '../spriteArt';
import {
  setDepthIfChanged,
  setFrameIfChanged,
  setTextureIfChanged,
  syncSprites,
} from '../spriteSync';
import { StatusOverlay } from '../statusOverlay';
import { Hud, type DevActions } from '../ui/hud';
import { View } from '../view';
import { Motion } from '../motion';
import { walkBob, ZOMBIE_FACING } from '../walkerView';
import { WorkerFigures } from '../workerFigures';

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
  private workers!: WorkerFigures;
  private motion!: Motion;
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

  preload(): void {
    loadSprites(this);
  }

  create(): void {
    createPlaceholderArt(this);
    const sprites = createSpriteAnimations(this);
    this.motion = new Motion(() => this.session.clock.tickProgress);
    this.view = new View(this, () => this.session.state.floorSize);
    this.workers = new WorkerFigures(this, this.view, this.motion, sprites);
    this.editor = new ItemEditor(this, this.session.state, this.view);
    this.overlay = new StatusOverlay(this, this.view, this.motion, (id) => this.workers.hands(id));
    this.hud = new Hud(document.body, {
      onToggleEdit: () => this.setEditMode(!this.editMode),
      onTurn: () => this.editor.turnSelected(),
      onHire: () => hireWorker(this.session.state),
      onShop: () => this.openShop(),
      onCookbook: () => this.hud.openCookbook(cookbook(this.session.state, this.settings.cookMs)),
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

  update(time: number, delta: number): void {
    const state = this.session.state;
    const events = this.session.update(delta, () => {
      this.motion.remember(state.workers);
      this.motion.remember(state.customers);
    });
    if (state.floorSize !== this.drawnFloorSize) {
      this.drawFloor();
      this.view.fit(); // the floor grew: zoom out to show all of it
    }
    this.syncItems();
    this.workers.update(state, time);
    this.syncCustomers();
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
    this.hud.setHire(hireCheck(state).result, hireCost(state), nextSlotLevel(state));
    this.hud.setTurnable(this.editor.canTurn); // the editor only selects in edit mode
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

  /** What an item's sprite shows: its texture and frame. */
  itemLook(id: number) {
    const sprite = this.itemSprites.get(id);
    return sprite && { texture: sprite.texture.key, frame: sprite.frame.name };
  }

  /** What a worker's sprite shows: its animation, mirroring, depth and screen bounds. */
  workerLook(id: number) {
    const sprite = this.workers.sprite(id);
    if (!sprite) return undefined;
    const bounds = sprite.getBounds();
    const top = this.view.worldToScreen({ x: bounds.centerX, y: bounds.top });
    const bottom = this.view.worldToScreen({ x: bounds.centerX, y: bounds.bottom });
    return {
      anim: sprite.anims.currentAnim?.key ?? null,
      /** The frame shown: an animation's, or one of `place` while handling a load. */
      frame: sprite.frame.name,
      flipX: sprite.flipX,
      depth: sprite.depth,
      top,
      bottom,
    };
  }

  /** Where the load a worker carries is drawn (its bottom centre, screen px), if any. */
  carriedLook(workerId: number) {
    const sprite = this.overlay.carried(workerId);
    return sprite && this.view.worldToScreen({ x: sprite.x, y: sprite.y });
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
        this.view.world(
          this.add.image(0, 0, FURNITURE_SPRITE, furnitureFrame(item.kind, item.facing)),
        ),
      (sprite, item) => {
        setFrameIfChanged(sprite, furnitureFrame(item.kind, item.facing));
        const foot = this.itemFoot(item);
        const dragging = this.editor.isDragging(item);
        // A dragged item floats above everything so it is never hidden by what it passes over.
        sprite.setPosition(foot.x, foot.y).setAlpha(dragging ? 0.8 : 1);
        setDepthIfChanged(sprite, dragging ? OVERLAY_DEPTH - 1 : depthAt(foot));
        if (this.editor.isBlocked(item)) sprite.setTint(BLOCKED_TINT);
        else sprite.clearTint();
      },
    );
  }

  /** Customers (placeholders): turned to face where they walk, bobbing while walking. */
  private syncCustomers(): void {
    const state = this.session.state;
    syncSprites(
      this.customerSprites,
      state.customers,
      (c) => this.view.world(this.add.image(0, 0, ZOMBIE_FACING[c.facing].view)).setOrigin(0.5, 1),
      (sprite, customer) => {
        const { pos, foot, depth, moving } = this.motion.drawn(state, customer);
        const facing = ZOMBIE_FACING[customer.facing];
        setTextureIfChanged(sprite, facing.view);
        sprite.setFlipX(facing.flipX).setPosition(foot.x, foot.y - walkBob(pos, moving));
        setDepthIfChanged(sprite, depth);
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

  /** In edit mode, pressing on an item and moving drags it; anything else that moves pans. */
  private setUpInput(): void {
    listenForGestures(this, (x, y) => this.view.screenToWorld(x, y), {
      draggableAt: (world) => (this.editMode ? (this.editor.itemUnder(world)?.id ?? null) : null),
      tap: (world) => this.onTap(world),
      pan: (dx, dy) => this.view.pan(dx, dy),
      drag: (itemId, world) => this.editor.dragTo(itemId, world),
      endDrag: () => this.editor.endDrag(),
      zoom: (step) => this.view.zoomBy(step),
    });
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
