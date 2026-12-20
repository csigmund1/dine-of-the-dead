import type Phaser from 'phaser';
import { customerTable, patienceLeft } from '../sim/customers';
import { isStation, type PlacedItem } from '../sim/items';
import type { SimEvent } from '../sim/ledger';
import { cookProgress, isDone, stations, stockedCounters } from '../sim/kitchen';
import type { GameState } from '../sim/state';
import type { Cargo } from '../sim/workers';
import { depthAt, ON_TILE, type Point } from './iso';
import { aboveItem } from './furnitureArt';
import { DIRTY_PLATE, DISH_SPRITE, drawnDishes, servingLook } from './dishArt';
import { TEX } from './placeholderArt';
import type { SpriteIndex } from './spriteIndex';
import { lookOf, setDepthIfChanged, setLookIfChanged, syncSprites, type Look } from './spriteSync';
import type { View } from './view';
import type { Motion } from './motion';
import { OrderBubbles, type BubbleAt } from './orderBubbles';
import { carriedDepth } from './walkerView';

/** Progress bar size in screen px, and its gap above the item's top in world px. */
const BAR = { width: 40, height: 7, gap: 15 };
/** How far (world px) a prop sinks into the item's top surface: it stands on the top, not its edge. */
const PROP_SINK = 4;
const POT: Look = { texture: TEX.pot };
/** How far (world px) two servings carried at once are drawn either side of the hands. */
const SERVING_APART = 8;
/** How far (world px) each plate of a carried pile is above the one under it, and the most drawn. */
const PLATE_STEP = 2;
const MAX_PILE = 4;
/** More pictures than any load is drawn with; keeps workers' sprite ids apart (see carriedId). */
const MAX_PARTS = 16;

/** How far (screen px) and how long (ms) a payment amount floats up before fading. */
const FLOAT_RISE = 28;
const FLOAT_MS = 1000;
/** Height (world px) of a figure's head above its feet, for the patience bar. */
const HEAD_HEIGHT = 44;
/** Where a patience bar is drawn (its bottom centre, world px) over a zombie with feet at `foot`. */
const patienceBarAt = (foot: Point): Point => ({
  x: foot.x,
  y: foot.y - HEAD_HEIGHT - BAR.gap / 2,
});
/** Gap (world px) between the top of a patience bar and the tail of the order bubble above it. */
const BUBBLE_GAP = 1;

/**
 * Where a zombie's order bubble ends its tail (world px): just above its patience bar, whose height
 * (and 1 px frame) is in screen px, so fewer world px at a closer `zoom`.
 */
export function orderBubbleTip(foot: Point, zoom: number): Point {
  const bar = patienceBarAt(foot);
  return { x: bar.x, y: bar.y - (BAR.height + 1) / zoom - BUBBLE_GAP };
}
const BAR_COLORS = {
  frame: 0x1a1420,
  empty: 0x433650,
  good: 0x8fd16a,
  warn: 0xe0b040,
  bad: 0xd14a4a,
} as const;
/** Patience bar colour by how much is left: green, then amber, then red. */
const patienceColor = (left: number): number =>
  left > 0.5 ? BAR_COLORS.good : left > 0.25 ? BAR_COLORS.warn : BAR_COLORS.bad;

/**
 * Shows what the kitchen is doing: pots and food drawn in the world, plus screen-space progress
 * bars and serving counts (screen space keeps small text and bars crisp at any zoom).
 */
export class StatusOverlay {
  private readonly propSprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly carrySprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly servingLabels = new Map<number, Phaser.GameObjects.Text>();
  private readonly bars: Phaser.GameObjects.Graphics;
  private readonly orderBubbles: OrderBubbles;
  /** The recipes with a serving picture; the rest show the placeholder bowl. */
  private readonly dishes: ReadonlySet<string>;
  /**
   * Gap (world px) between a counter's top and its servings label: just over the tallest serving
   * (a dish on its plate fills at most its frame's height).
   */
  private readonly labelGap: number;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
    /** Where a worker's hands hold its load this frame, from its feet (WorkerFigures.hands). */
    private readonly hands: (workerId: number) => Point,
    sprites: SpriteIndex,
  ) {
    this.bars = view.screen(scene.add.graphics());
    this.dishes = drawnDishes(sprites);
    this.orderBubbles = new OrderBubbles(scene, view, this.dishes);
    this.labelGap = (sprites.sprites[DISH_SPRITE]?.frame.h ?? 0) - PROP_SINK + 3;
  }

  /**
   * `itemFoot` gives where an item is drawn right now (it may be mid-drag); `events` are what the
   * sim reported this frame.
   */
  update(
    state: GameState,
    itemFoot: (item: PlacedItem) => Point,
    events: readonly SimEvent[],
  ): void {
    const stocked = stockedCounters(state);
    const above = (item: PlacedItem, gap: number): Point =>
      aboveItem(itemFoot(item), item.kind, gap);

    // What sits on top of items: food on counters, finished pots, meals and dirty plates.
    const props = propLooks(state, this.dishes);
    syncSprites(
      this.propSprites,
      state.items.filter((item) => props.has(item.id)),
      () => this.worldImage(TEX.bowl),
      (sprite, item) => {
        const p = above(item, -PROP_SINK);
        const look = props.get(item.id);
        if (look) setLookIfChanged(sprite, look);
        sprite.setPosition(p.x, p.y);
        setDepthIfChanged(sprite, depthAt(itemFoot(item)) + ON_TILE.itemFront);
      },
    );

    // In a worker's hands: a whole pot, a serving or two, or dirty plates for the sink.
    syncSprites(
      this.carrySprites,
      state.workers.flatMap((worker) =>
        cargoParts(worker.carrying, this.dishes).map((part, n) => ({
          id: carriedId(worker.id, n),
          worker,
          part,
        })),
      ),
      () => this.worldImage(TEX.pot),
      (sprite, { worker, part }) => {
        const { foot, depth } = this.motion.drawn(worker);
        const hands = this.hands(worker.id);
        setLookIfChanged(sprite, part.look);
        sprite.setPosition(foot.x + hands.x + part.x, foot.y + hands.y + part.y);
        setDepthIfChanged(sprite, carriedDepth(depth, worker.facing));
      },
    );

    this.showPayments(state, events);

    syncSprites(
      this.servingLabels,
      stocked,
      () =>
        this.view.screen(
          this.scene.add
            .text(0, 0, '', {
              fontFamily: 'monospace',
              fontSize: '13px',
              color: '#e8e2d6',
              backgroundColor: '#1a1420cc',
              padding: { x: 3, y: 1 },
            })
            .setOrigin(0.5, 1),
        ),
      (label, item) => {
        const p = this.view.worldToScreen(above(item, this.labelGap));
        label.setText(`×${item.dish?.servings ?? 0}`).setPosition(p.x, p.y);
      },
    );

    // Progress bars over stations with an unfinished dish; patience bars over waiting zombies.
    this.bars.clear();
    for (const station of stations(state)) {
      if (!station.job || isDone(station.job)) continue;
      this.drawBar(above(station, BAR.gap), cookProgress(station.job), BAR_COLORS.good);
    }
    // A zombie waiting for food: its patience bar, and over it a thought bubble with its dish.
    const bubbles: BubbleAt[] = [];
    for (const customer of state.customers) {
      if (customer.stage !== 'waiting') continue;
      const { foot } = this.motion.drawn(customer);
      const left = patienceLeft(state, customer.waitedMs);
      this.drawBar(patienceBarAt(foot), left, patienceColor(left));
      const tip = orderBubbleTip(foot, this.view.zoom);
      bubbles.push({ id: customer.id, recipeId: customer.order, tip, depth: depthAt(foot) });
    }
    this.orderBubbles.update(bubbles);
  }

  /**
   * A zombie's order bubble: the dish shown in it and the bubble's bottom (screen px), or undefined
   * if it has none (for browser tests).
   */
  orderBubble(customerId: number): { dish: Look; bottom: Point } | undefined {
    const parts = this.orderBubbles.parts(customerId);
    if (!parts) return undefined;
    const bounds = parts.bubble.getBounds();
    return {
      dish: lookOf(parts.dish),
      bottom: this.view.worldToScreen({ x: bounds.centerX, y: bounds.bottom }),
    };
  }

  /** What sits on top of an item, by item id (for browser tests). */
  prop(itemId: number): Phaser.GameObjects.Image | undefined {
    return this.propSprites.get(itemId);
  }

  /** The `n`th part of the load a worker carries (see cargoParts; for browser tests). */
  carried(workerId: number, n = 0): Phaser.GameObjects.Image | undefined {
    return this.carrySprites.get(carriedId(workerId, n));
  }

  /** Floats "+N" over each zombie that paid during the ticks this frame ran. */
  private showPayments(state: GameState, events: readonly SimEvent[]): void {
    for (const event of events) {
      if (event.kind !== 'paid') continue;
      const customer = state.customers.find((c) => c.id === event.customerId);
      if (!customer) continue; // already out of the door
      const { foot } = this.motion.drawn(customer);
      this.floatText(`+${event.amount}`, { x: foot.x, y: foot.y - HEAD_HEIGHT });
    }
  }

  private floatText(text: string, at: Point): void {
    const p = this.view.worldToScreen(at);
    const label = this.view.screen(
      this.scene.add
        .text(p.x, p.y, text, {
          fontFamily: 'monospace',
          fontSize: '16px',
          color: '#f2d060',
          stroke: '#1a1420',
          strokeThickness: 4,
        })
        .setOrigin(0.5, 1),
    );
    this.scene.tweens.add({
      targets: label,
      y: p.y - FLOAT_RISE,
      alpha: 0,
      duration: FLOAT_MS,
      onComplete: () => label.destroy(),
    });
  }

  /** A screen-space bar centred above world point `at`, filled to `fraction` (0–1). */
  private drawBar(at: Point, fraction: number, color: number): void {
    const p = this.view.worldToScreen(at);
    const x = Math.round(p.x - BAR.width / 2);
    const y = Math.round(p.y - BAR.height);
    const g = this.bars;
    g.fillStyle(BAR_COLORS.frame).fillRect(x - 1, y - 1, BAR.width + 2, BAR.height + 2);
    g.fillStyle(BAR_COLORS.empty).fillRect(x, y, BAR.width, BAR.height);
    const filled = Math.round(BAR.width * fraction);
    if (filled > 0) g.fillStyle(color).fillRect(x, y, filled, BAR.height);
  }

  private worldImage(texture: string): Phaser.GameObjects.Image {
    return this.view.world(this.scene.add.image(0, 0, texture).setOrigin(0.5, 1));
  }
}

/**
 * What is drawn on top of each item that has something on it, by item id: a serving of the dish on
 * a stocked counter, a finished pot on a station, the meal in front of an eating zombie, or dirty
 * plates. `dishes` lists the recipes with a serving picture.
 */
export function propLooks(state: GameState, dishes: ReadonlySet<string>): Map<number, Look> {
  const props = new Map<number, Look>();
  for (const item of state.items) {
    if (item.kind === 'counter' && item.dish)
      props.set(item.id, servingLook(item.dish.recipeId, dishes));
    if (isStation(item) && item.job && isDone(item.job)) props.set(item.id, POT);
    if (item.kind === 'table' && item.dirtyPlates > 0) props.set(item.id, DIRTY_PLATE);
  }
  for (const customer of state.customers) {
    if (customer.stage !== 'eating') continue;
    const table = customerTable(state, customer);
    if (table) props.set(table.id, servingLook(customer.order, dishes));
  }
  return props;
}

/** One picture of a load, and where it is from the hands, in world px. */
export interface CargoPart extends Point {
  look: Look;
}

/**
 * What a worker carries is drawn as: a whole pot, its servings side by side, or a pile of dirty
 * plates (bottom one first).
 */
export function cargoParts(cargo: Cargo | null, dishes: ReadonlySet<string>): CargoPart[] {
  switch (cargo?.kind) {
    case 'pot':
      return [{ look: POT, x: 0, y: 0 }];
    case 'serving': {
      const look = servingLook(cargo.recipeId, dishes);
      if (cargo.count === 1) return [{ look, x: 0, y: 0 }];
      return [-SERVING_APART, SERVING_APART].map((x) => ({ look, x, y: 0 }));
    }
    case 'plates':
      return Array.from({ length: Math.min(cargo.count, MAX_PILE) }, (_, n) => ({
        look: DIRTY_PLATE,
        x: 0,
        y: 0 - n * PLATE_STEP,
      }));
    default:
      return [];
  }
}

/** The sprite id of the `n`th part of a worker's load. */
const carriedId = (workerId: number, n: number): number => workerId * MAX_PARTS + n;
