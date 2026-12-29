import Phaser from 'phaser';
import { isStove, type PlacedItem, type Stove } from '../../sim/items';
import { RECIPES } from '../../sim/recipes';
import { SOUS_CHEF_CUT_MS } from '../../sim/vips';
import {
  cookbookPages,
  cookbookShelf,
  secretPages,
  type CookbookEntry,
  type ShelfBook,
} from '../../sim/cookbook';
import { SECRET_BOOK_ID } from '../../sim/secretDishes';
import { canTakeOrder, isStocked, startCooking, type StockedCounter } from '../../sim/kitchen';
import { bellStatus, ringBell } from '../../sim/dinnerBell';
import { gainXp, grantCoins, type SimEvent } from '../../sim/ledger';
import { levelProgress, xpToNextLevel } from '../../sim/levels';
import { itemAt } from '../../sim/occupancy';
import { sellCheck, sellItem, sellPrice } from '../../sim/sell';
import { buyBook, buyItem, expandFloor, expansionOption, shopOptions } from '../../sim/shop';
import { shopBoard } from '../../sim/shopBoard';
import { buyNode, buyNodeCheck, resetCheck, resetCost, resetTree } from '../../sim/skillTree';
import { throwOut, throwOutSplit } from '../../sim/throwOut';
import {
  hireCheck,
  hireCost,
  hireWorker,
  MAX_WORKERS,
  nextSlotLevel,
  sendWorker,
} from '../../sim/workers';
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
import { recipeRow, secretRow, type DishRow } from '../ui/bookcase/dishRows';
import { counterView } from '../ui/counterView';
import { statPages } from '../ui/encyclopedia/statLines';
import { Hud, type DevActions } from '../ui/hud';
import { CANT_SELL, type ForSale } from '../ui/sell/sellWords';
import {
  boughtNotice,
  ownedOf,
  pieceName,
  type GoodId,
  type Piece,
  type ShopStatus,
} from '../ui/shop/goods';
import { guestsOf } from '../guestBook';
import { View } from '../view';
import { Motion } from '../motion';
import { CustomerFigures } from '../customerFigures';
import { SoundWaves } from '../soundWaves';
import { zombieName } from '../zombieEntries';
import { sendAway, type Customer } from '../../sim/customers';
import { hasNewGuest, lookAtGuest, meetEveryone } from '../../sim/guests';
import { lookOf } from '../../sim/looks';
import { WorkerFigures } from '../workerFigures';

const SOUS_CHEF_HOURS = SOUS_CHEF_CUT_MS / 3_600_000;

/** Dev mode: what the "+coins" cheat gives. */
const CHEAT_COINS = 100;

export class RestaurantScene extends Phaser.Scene {
  private session!: Session;
  private settings!: Settings;
  private view!: View;
  private hud!: Hud;
  private overlay!: StatusOverlay;
  private debugText: Phaser.GameObjects.Text | undefined;
  private backdrop!: BackdropView;
  private readonly itemSprites = new Map<number, Phaser.GameObjects.Image>();
  /** The backrests of chairs seen from behind, drawn over whoever sits there. */
  private readonly chairBacks = new Map<number, Phaser.GameObjects.Image>();
  private workers!: WorkerFigures;
  private customers!: CustomerFigures;
  private soundWaves!: SoundWaves;
  private motion!: Motion;
  /** Read-only views for the browser tests (see sceneProbe.ts). */
  probe!: SceneProbe;
  /** The stove the cookbook was opened for, if one was tapped. */
  private cookOn: Stove | null = null;
  /**
   * Play mode: tapping a free stove opens the cookbook for it, a counter with food its
   * panel. Edit mode: tapping/dragging moves furniture.
   */
  private editMode = false;
  editor!: ItemEditor;
  /** The item just bought, until the shop gives the diner back. */
  private bought: PlacedItem | null = null;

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
    const spriteOf = (customer: Customer) => this.settings.look ?? lookOf(customer);
    this.customers = new CustomerFigures(this, this.view, this.motion, spriteOf, sprites);
    this.soundWaves = new SoundWaves(this, this.view, this.motion, spriteOf);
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
      soundWaves: this.soundWaves,
      overlay: this.overlay,
    });
    this.hud = new Hud(document.body, {
      onEdit: () => this.setEditMode(!this.editMode),
      onShop: () => this.hud.openShop(),
      onCook: () => this.openCookbook(),
      onBrains: () => this.hud.openBrain(),
      onBell: () => ringBell(this.session.state),
      onGuests: () => this.hud.openGuests(),
      onGuestSeen: (id) => lookAtGuest(this.session.state, id),
      onResetGame: () => {
        this.session.startOver(Date.now());
        window.location.reload();
      },
      onBuyBook: (book) => buyBook(this.session.state, book),
      onCookDish: (entry) => this.cookFromBook(entry),
      onBuyNode: (id) => buyNode(this.session.state, id),
      onResetBrain: () => resetTree(this.session.state),
      onBuyItem: (piece) => this.buyFromShop(piece),
      onExpand: () => expandFloor(this.session.state) === 'ok',
      onHire: () => hireWorker(this.session.state) === 'ok',
      onBought: (id) => this.leaveShop(id),
      onSell: (id) => {
        if (sellItem(this.session.state, id) === 'ok') this.editor.clear();
      },
      onCantSell: (why) => this.hud.showNotice(why),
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
    this.soundWaves.update(state);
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
        scrapbook: () => ({ guests: guestsOf(state), stats: () => statPages(state) }),
        hasNewGuest: hasNewGuest(state),
        dishes: (book) => this.dishesOf(book),
        editing: this.editMode,
        bell: bellStatus(state),
        shop: () => this.shopStatus(),
        forSale: this.itemForSale(),
        skills: {
          level: state.level,
          brains: state.brains,
          owned: state.ownedNodes,
          stateOf: (id) => buyNodeCheck(state, id).result,
          reset: { result: resetCheck(state).result, cost: resetCost(state) },
        },
      },
      time,
    );
    for (const event of events) {
      if (event.kind === 'met') this.hud.showNotice(`New zombie: ${zombieName(event.look)}`);
      if (event.kind === 'levelUp') this.hud.showLevelUp(event.level, event.unlocks);
      if (event.kind === 'sousChefCut') {
        this.hud.showNotice(
          `The Sous-Chef cut ${SOUS_CHEF_HOURS} h off ${RECIPES[event.recipeId].name}.`,
        );
      }
    }
  }

  /** Opens the cookbook, for a tapped stove or for any that is free. */
  private openCookbook(stove: Stove | null = null): void {
    this.cookOn = stove;
    this.hud.openCookbook(stove !== null);
  }

  /** A book's dishes as the cookbook shows them, cooked on the tapped stove if there is one. */
  private dishesOf(book: ShelfBook['id']): DishRow[] {
    const { state } = this.session;
    if (book === SECRET_BOOK_ID) return secretPages(state).map(secretRow);
    const { cookMs } = this.settings;
    return cookbookPages(state, book, cookMs, this.cookOn?.id ?? null).map(recipeRow);
  }

  private cookFromBook({ id, stoveId }: CookbookEntry): void {
    if (stoveId !== null) startCooking(this.session.state, stoveId, id, this.settings.cookMs);
    this.hud.closeMenu();
  }

  /** The level-up cheat only adds XP; the next tick grants the level like any other. */
  private devCheats(): DevActions {
    const state = this.session.state;
    return {
      onAddCoins: () => grantCoins(state, CHEAT_COINS),
      onLevelUp: () => gainXp(state, xpToNextLevel(state)),
      onMeetEveryone: () => meetEveryone(state),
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
      (item) => this.view.world(this.add.image(0, 0, FURNITURE_SPRITE, furnitureFrame(item))),
      (sprite, item) => {
        setFrameIfChanged(sprite, furnitureFrame(item));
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
    if (isStove(item) && canTakeOrder(item)) {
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

  /** What is selected in edit mode, as the Sell tag shows it. */
  private itemForSale(): ForSale | null {
    const item = this.editMode ? this.editor.selectedItem() : undefined;
    if (!item) return null;
    const { result } = sellCheck(this.session.state, item.id);
    return {
      id: item.id,
      name: pieceName(item),
      price: sellPrice(item.kind),
      obstacle: result === 'ok' || result === 'noItem' ? null : CANT_SELL[result](item.kind),
    };
  }

  // --- The shop ---

  private shopStatus(): ShopStatus {
    const { state } = this.session;
    return {
      coins: state.coins,
      level: state.level,
      items: shopOptions(state).map((option) => ({
        ...option,
        owned: ownedOf(state.items, option.kind),
      })),
      hire: {
        result: hireCheck(state).result,
        cost: hireCost(state),
        slotLevel: nextSlotLevel(state),
      },
      workers: state.workers.length,
      maxWorkers: MAX_WORKERS,
      expansion: expansionOption(state),
      floorSize: state.floorSize,
      furniture: state.items.map(({ tile }) => ({ ...tile })),
      board: shopBoard(state),
    };
  }

  private buyFromShop({ kind, set }: Piece): boolean {
    const item = buyItem(this.session.state, kind, set);
    if (typeof item === 'string') return false;
    this.bought = item;
    return true;
  }

  /** Back in the diner: a bought item is selected in edit mode, so the player can move it. */
  private leaveShop(id: GoodId): void {
    const { bought } = this;
    this.bought = null;
    if (bought) {
      this.setEditMode(true);
      this.editor.selectItem(bought);
    }
    this.hud.showNotice(boughtNotice(this.shopStatus(), id));
  }
}
