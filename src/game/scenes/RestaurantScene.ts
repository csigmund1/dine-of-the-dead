import Phaser from 'phaser';
import { isStation, type PlacedItem, type Station } from '../../sim/items';
import { SHOP } from '../../sim/catalog';
import { RECIPES } from '../../sim/recipes';
import { SOUS_CHEF_CUT_MS } from '../../sim/vips';
import type { BookId } from '../../sim/books';
import { cookbookPages, cookbookShelf, secretPages } from '../../sim/cookbook';
import { SECRET_BOOK_ID } from '../../sim/secretDishes';
import { canTakeOrder, isStocked, startCooking, type StockedCounter } from '../../sim/kitchen';
import { bellStatus, ringBell } from '../../sim/dinnerBell';
import { gainXp, grantCoins, type SimEvent } from '../../sim/ledger';
import { levelProgress, xpToNextLevel } from '../../sim/levels';
import { itemAt } from '../../sim/occupancy';
import { buyBook, buyItem, expandFloor, expansionOption, shopOptions } from '../../sim/shop';
import { buyNode, resetTree } from '../../sim/skillTree';
import { throwOut, throwOutSplit } from '../../sim/throwOut';
import { hireCheck, hireCost, hireWorker, nextSlotLevel, sendWorker } from '../../sim/workers';
import { startAutosave } from '../autosave';
import { listenForGestures } from '../gestures';
import { BackdropView } from '../backdropView';
import { SceneProbe } from './sceneProbe';
import { depthAt, ON_TILE, tileToWorld, worldToTile, type Point } from '../iso';
import { BLOCKED_TINT, ItemEditor, OVERLAY_DEPTH } from '../itemEditor';
import {
  CHAIR_BACK_SPRITE,
  chairBackFrame,
  FURNITURE_SPRITE,
  furnitureFrame,
} from '../furnitureArt';
import { createPlaceholderArt } from '../placeholderArt';
import type { Session } from '../session';
import { searchForPreset, type Settings } from '../settings';
import { createSpriteAnimations, loadSprites } from '../spriteArt';
import { setDepthIfChanged, setFrameIfChanged, syncSprites } from '../spriteSync';
import { StatusOverlay } from '../statusOverlay';
import { BrainView } from '../ui/brainView';
import { bookView, secretBookView, shelfView } from '../ui/cookbookView';
import { counterView } from '../ui/counterView';
import { Hud, type DevActions } from '../ui/hud';
import { View } from '../view';
import { Motion } from '../motion';
import { CustomerFigures } from '../customerFigures';
import { customerSprite } from '../pose';
import { sendAway, type Customer } from '../../sim/customers';
import { WorkerFigures } from '../workerFigures';

const SOUS_CHEF_HOURS = SOUS_CHEF_CUT_MS / 3_600_000;

/** Dev mode: what the "+coins" cheat gives. */
const CHEAT_COINS = 100;

export class RestaurantScene extends Phaser.Scene {
  private session!: Session;
  private settings!: Settings;
  private view!: View;
  private hud!: Hud;
  /** The brain screen last opened; only kept up to date while it is on screen. */
  private brain: BrainView | undefined;
  private overlay!: StatusOverlay;
  private debugText: Phaser.GameObjects.Text | undefined;
  private backdrop!: BackdropView;
  private readonly itemSprites = new Map<number, Phaser.GameObjects.Image>();
  /** The backrests of chairs seen from behind, drawn over whoever sits there. */
  private readonly chairBacks = new Map<number, Phaser.GameObjects.Image>();
  private workers!: WorkerFigures;
  private customers!: CustomerFigures;
  private motion!: Motion;
  /** Read-only views for the browser tests (see sceneProbe.ts). */
  probe!: SceneProbe;
  /** The first book in view on the cookbook shelf, so Back and buying show the shelf where it was. */
  private shelfStart = 0;
  /**
   * Play mode: tapping a free stove or oven opens the cookbook for it, a counter with food its
   * panel. Edit mode: tapping/dragging moves furniture.
   */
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
    this.backdrop = new BackdropView(this, this.view);
    this.backdrop.sync(this.session.state.floorSize);
    this.workers = new WorkerFigures(this, this.view, this.motion, sprites);
    const spriteOf = (customer: Customer) => this.settings.look ?? customerSprite(customer);
    this.customers = new CustomerFigures(this, this.view, this.motion, spriteOf, sprites);
    this.editor = new ItemEditor(this, this.session.state, this.view);
    this.overlay = new StatusOverlay(
      this,
      this.view,
      this.motion,
      (id) => this.workers.hands(id),
      spriteOf,
      sprites,
    );
    this.probe = new SceneProbe({
      view: this.view,
      editor: this.editor,
      backdrop: this.backdrop,
      itemSprites: this.itemSprites,
      chairBacks: this.chairBacks,
      workers: this.workers,
      customers: this.customers,
      overlay: this.overlay,
    });
    this.hud = new Hud(document.body, {
      onEdit: () => this.setEditMode(!this.editMode),
      onShop: () => this.openShop(),
      onCook: () => this.openCookbook(),
      onBrains: () => this.openBrain(),
      onBell: () => ringBell(this.session.state),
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
    if (this.backdrop.sync(state.floorSize)) this.view.fit(); // the floor grew: show all of it
    this.syncItems();
    this.workers.update(state, time);
    this.customers.update(state);
    this.editor.update();
    this.overlay.update(state, (item) => this.itemFoot(item), events);
    this.updateHud(events, time);
    this.updateDebugText();
  }

  private updateHud(events: readonly SimEvent[], time: number): void {
    const state = this.session.state;
    this.hud.update(
      {
        coins: state.coins,
        level: state.level,
        progress: levelProgress(state),
        brains: state.brains,
        shelf: cookbookShelf(state),
        editing: this.editMode,
        bell: bellStatus(state),
      },
      time,
    );
    if (this.brain?.root.isConnected) this.brain.refresh();
    for (const event of events) {
      if (event.kind === 'levelUp') this.hud.showLevelUp(event.level, event.unlocks);
      if (event.kind === 'sousChefCut') {
        this.hud.showNotice(
          `The Sous-Chef cut ${SOUS_CHEF_HOURS} h off ${RECIPES[event.recipeId].name}.`,
        );
      }
    }
  }

  /**
   * The cookbook shelf, from the Cookbook button or for a tapped stove or oven (`station`), which
   * is then where its dishes are cooked. Buying a book shows the shelf again with it owned.
   */
  private openCookbook(station: Station | null = null, start = 0): void {
    const state = this.session.state;
    const plaque = station ? `Cook on this ${SHOP[station.kind].name.toLowerCase()}` : undefined;
    this.shelfStart = start;
    const shelf = cookbookShelf(state);
    this.hud.openCookbook(
      shelfView(
        state.level,
        shelf,
        {
          onOpen: (id) =>
            id === SECRET_BOOK_ID ? this.openSecretBook(0, station) : this.openBook(id, 0, station),
          onBuy: (id) => {
            buyBook(state, id);
            this.openCookbook(station, this.shelfStart);
          },
          onMove: (to) => (this.shelfStart = to),
        },
        plaque,
        start,
      ),
      shelf,
    );
  }

  /** The Necronomicuisine at a spread: its secret dishes, none of them cookable. */
  private openSecretBook(spread: number, station: Station | null): void {
    const state = this.session.state;
    this.hud.openCookbook(
      secretBookView(state.level, secretPages(state), spread, {
        onBack: () => this.openCookbook(station, this.shelfStart),
        onPage: (to) => this.openSecretBook(to, station),
      }),
      cookbookShelf(state),
    );
  }

  /**
   * An open cookbook at a spread. Cooking from it starts the dish on `station`, or else on the free
   * station the page named, and closes the book.
   */
  private openBook(book: BookId, spread: number, station: Station | null): void {
    const state = this.session.state;
    const { cookMs } = this.settings;
    const pages = cookbookPages(state, book, cookMs, station?.id ?? null);
    this.hud.openCookbook(
      bookView(state.level, book, pages, spread, {
        onBack: () => this.openCookbook(station, this.shelfStart),
        onPage: (to) => this.openBook(book, to, station),
        onCook: ({ id, stationId }) => {
          if (stationId !== null) startCooking(state, stationId, id, cookMs);
          this.hud.closeMenu();
        },
      }),
      cookbookShelf(state),
    );
  }

  private openBrain(): void {
    const state = this.session.state;
    this.brain = new BrainView(state, {
      onBuy: (id) => buyNode(state, id),
      onReset: () => resetTree(state),
    });
    this.hud.openBrain(this.brain.root);
    this.brain.centre();
  }

  /** The level-up cheat only adds XP; the next tick grants the level like any other. */
  private devCheats(): DevActions {
    const state = this.session.state;
    return {
      onAddCoins: () => grantCoins(state, CHEAT_COINS),
      onLevelUp: () => gainXp(state, xpToNextLevel(state)),
      preset: this.settings.preset,
      onPreset: (id) => window.location.assign(searchForPreset(window.location.search, id)),
    };
  }

  // --- Drawing ---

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
    // A dragged chair floats above everyone, so it needs no second backrest.
    const backs = this.session.state.items.flatMap((item) => {
      const frame = this.editor.isDragging(item) ? null : chairBackFrame(item);
      return frame ? [{ id: item.id, foot: this.itemFoot(item), frame }] : [];
    });
    syncSprites(
      this.chairBacks,
      backs,
      ({ frame }) => this.view.world(this.add.image(0, 0, CHAIR_BACK_SPRITE, frame)),
      (sprite, { foot, frame }) => {
        setFrameIfChanged(sprite, frame);
        sprite.setPosition(foot.x, foot.y);
        setDepthIfChanged(sprite, depthAt(foot) + ON_TILE.itemFront);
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
    const chef = this.chefAt(world);
    if (chef !== undefined) {
      sendAway(state, chef); // a Wandering Chef leaves, taking its pot if it has not been put down
      return;
    }
    const tile = worldToTile(world);
    const item = itemAt(state, tile);
    if (isStation(item) && canTakeOrder(item)) {
      this.openCookbook(item);
      return;
    }
    if (item?.kind === 'counter' && isStocked(item)) {
      this.openCounter(item);
      return;
    }
    this.hud.closeMenu();
    if (!this.settings.dev || item) return;
    // Dev only: tapping empty floor sends an idle worker there (handy for testing paths).
    const worker = state.workers.find((w) => !w.task);
    if (worker) sendWorker(state, worker.id, tile);
  }

  /** The id of the Wandering Chef under the pointer, if one is. */
  private chefAt(world: Point): number | undefined {
    return this.session.state.customers.find(
      (c) =>
        c.kind === 'wandering-chef' &&
        this.customers.sprite(c.id)?.getBounds().contains(world.x, world.y),
    )?.id;
  }

  /** A counter's food, and Throw out (which asks first). */
  private openCounter(counter: StockedCounter): void {
    const state = this.session.state;
    const info = { dish: { ...counter.dish }, split: throwOutSplit(state, counter) };
    this.hud.openCounter(
      counterView(info, () => {
        throwOut(state, counter.id, info.split.thrown); // no more than the player agreed to
        this.hud.closeMenu();
      }),
    );
  }

  /** A bought item lands on a free tile, selected in edit mode so the player can move it. */
  private openShop(): void {
    const state = this.session.state;
    this.hud.openShop({
      coins: state.coins,
      hire: {
        result: hireCheck(state).result,
        cost: hireCost(state),
        slotLevel: nextSlotLevel(state),
      },
      expansion: expansionOption(state),
      items: shopOptions(state),
      onHire: () => hireWorker(state),
      onExpand: () => expandFloor(state),
      onPick: (kind) => {
        const item = buyItem(state, kind);
        if (typeof item === 'string') return; // the menu only offers what can be bought
        this.setEditMode(true);
        this.editor.selectItem(item);
      },
    });
  }
}
