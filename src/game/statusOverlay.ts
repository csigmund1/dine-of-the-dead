import type Phaser from 'phaser';
import type { Customer } from '../sim/customers';
import type { DishId } from '../sim/dishes';
import type { PlacedItem } from '../sim/items';
import type { SimEvent } from '../sim/ledger';
import { cookProgress, isDone, stations } from '../sim/kitchen';
import type { GameState } from '../sim/state';
import { isServingTwo } from '../sim/workers';
import { depthAt, ON_TILE, type Point } from './iso';
import { aboveItem } from './furnitureArt';
import { DISH_SPRITE, drawnDishes } from './dishArt';
import { countText, newCountLabel } from './countLabel';
import { TEX, THOUGHT_BUBBLE_ART } from './placeholderArt';
import type { SpriteIndex } from './spriteIndex';
import { lookOf, setDepthIfChanged, setLookIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import type { Motion } from './motion';
import { OrderBubbles, type BubbleAt } from './orderBubbles';
import { cargoParts, itemParts, PLATE_STEP, servingCounts } from './props';
import { Payments } from './payments';
import { seatedHeadTop, type ZombieSprite } from './pose';
import { carriedDepth } from './walkerView';

/** Progress bar size in screen px, and its gap above the item's top in world px. */
const BAR = { width: 40, height: 7, gap: 15 };
/** How far (world px) a prop sinks into the item's top surface: it stands on the top, not its edge. */
const PROP_SINK = 4;
/** More pictures than any prop is drawn with; keeps their sprite ids apart (see partId). */
const MAX_PARTS = 16;

/**
 * Where a zombie's order bubble ends its tail (world px): the bottom of its smallest dot rests on
 * the top of the seated zombie's head, centred on it (`head`: seatedHeadTop, from the feet).
 */
export const orderBubbleTip = (foot: Point, head: Point): Point => ({
  x: foot.x + head.x,
  y: foot.y + head.y,
});
const BAR_COLORS = {
  frame: 0x1a1420,
  empty: 0x433650,
  filled: 0x8fd16a,
} as const;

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
  readonly payments: Payments;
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
    /** The sprite each zombie is drawn with (its bubble rests on that head). */
    private readonly spriteOf: (customer: Customer) => ZombieSprite,
    sprites: SpriteIndex,
  ) {
    this.bars = view.screen(scene.add.graphics());
    this.dishes = drawnDishes(sprites);
    this.orderBubbles = new OrderBubbles(scene, view, this.dishes);
    this.payments = new Payments(scene, view, motion);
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
    const above = (item: PlacedItem, gap: number): Point =>
      aboveItem(itemFoot(item), item.kind, gap);

    // What sits on top of items: food on counters, finished pots, meals and dirty plates.
    const props = itemParts(state, this.dishes);
    syncSprites(
      this.propSprites,
      state.items.flatMap((item) =>
        (props.get(item.id) ?? []).map((part, n) => ({ id: partId(item.id, n), item, part })),
      ),
      () => this.worldImage(TEX.bowl),
      (sprite, { item, part }) => {
        const p = above(item, -PROP_SINK);
        setLookIfChanged(sprite, part.look);
        sprite.setPosition(p.x + part.x, p.y + part.y);
        setDepthIfChanged(sprite, depthAt(itemFoot(item)) + ON_TILE.itemFront);
      },
    );

    // In a worker's hands: a whole pot, servings, or dirty plates for the sink.
    syncSprites(
      this.carrySprites,
      state.workers.flatMap((worker) =>
        cargoParts(worker.carrying, isServingTwo(worker), this.dishes).map((part, n) => ({
          id: partId(worker.id, n),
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

    this.payments.show(state, events);

    // ×N over the counters, and over a Glutton's pile as it eats its way down.
    const counts = servingCounts(state);
    syncSprites(
      this.servingLabels,
      state.items.filter((item) => counts.has(item.id)),
      () => newCountLabel(this.scene, this.view).setOrigin(0.5, 1),
      (label, item) => {
        const pileHeight = ((props.get(item.id)?.length ?? 1) - 1) * PLATE_STEP;
        const p = this.view.worldToScreen(above(item, this.labelGap + pileHeight));
        label.setText(countText(counts.get(item.id) ?? 0)).setPosition(p.x, p.y);
      },
    );

    // Progress bars over stations with an unfinished dish.
    this.bars.clear();
    for (const station of stations(state)) {
      if (!station.job || isDone(station.job)) continue;
      this.drawBar(above(station, BAR.gap), cookProgress(station.job));
    }
    // A zombie waiting for food: a thought bubble with its dish over its head.
    const bubbles: BubbleAt[] = [];
    for (const customer of state.customers) {
      const shown = bubbleOf(customer);
      if (!shown) continue;
      // Only once it is drawn sitting, so the bubble appears where it stays, not gliding in.
      const { foot, moving } = this.motion.drawn(customer);
      if (moving) continue;
      const tip = orderBubbleTip(foot, seatedHeadTop(this.spriteOf(customer), customer.facing));
      bubbles.push({ id: customer.id, ...shown, tip, depth: depthAt(foot) });
    }
    this.orderBubbles.update(bubbles);
  }

  /**
   * A zombie's order bubble, or undefined if it has none (for browser tests): the dish shown, its
   * ×N, the end of its tail (the bottom of the smallest dot), the middle of its box and the middle of the
   * dish picture (screen px).
   */
  orderBubble(customerId: number) {
    const parts = this.orderBubbles.parts(customerId);
    if (!parts) return undefined;
    const bubble = parts.bubble.getBounds();
    const dish = parts.dish.getBounds();
    const { content } = THOUGHT_BUBBLE_ART;
    return {
      dish: lookOf(parts.dish),
      count: parts.count?.text ?? null,
      tail: this.view.worldToScreen({ x: parts.bubble.x, y: parts.bubble.y }),
      boxMiddle: this.view.worldToScreen({ x: bubble.left + content.x, y: bubble.top + content.y }),
      dishMiddle: this.view.worldToScreen({ x: dish.centerX, y: dish.centerY }),
    };
  }

  /** The `n`th picture of what sits on top of an item (see itemParts; for browser tests). */
  prop(itemId: number, n = 0): Phaser.GameObjects.Image | undefined {
    return this.propSprites.get(partId(itemId, n));
  }

  /** The ×N over an item (for browser tests). */
  countOver(itemId: number): string | undefined {
    return this.servingLabels.get(itemId)?.text;
  }

  /** The `n`th picture of the load a worker carries (see cargoParts; for browser tests). */
  carried(workerId: number, n = 0): Phaser.GameObjects.Image | undefined {
    return this.carrySprites.get(partId(workerId, n));
  }

  /** A screen-space bar centred above world point `at`, filled to `fraction` (0–1). */
  private drawBar(at: Point, fraction: number): void {
    const p = this.view.worldToScreen(at);
    const x = Math.round(p.x - BAR.width / 2);
    const y = Math.round(p.y - BAR.height);
    const g = this.bars;
    g.fillStyle(BAR_COLORS.frame).fillRect(x - 1, y - 1, BAR.width + 2, BAR.height + 2);
    g.fillStyle(BAR_COLORS.empty).fillRect(x, y, BAR.width, BAR.height);
    const filled = Math.round(BAR.width * fraction);
    if (filled > 0) g.fillStyle(BAR_COLORS.filled).fillRect(x, y, filled, BAR.height);
  }

  private worldImage(texture: string): Phaser.GameObjects.Image {
    return this.view.world(this.scene.add.image(0, 0, texture).setOrigin(0.5, 1));
  }
}

/** The sprite id of the `n`th picture of a prop (see Part) on an item or in a worker's hands. */
const partId = (ownerId: number, n: number): number => ownerId * MAX_PARTS + n;

/**
 * What a zombie's bubble shows, or null for none: the dish it waits for, or, for a Wandering Chef
 * holding its pot, the pot (until it is on a counter).
 */
function bubbleOf(customer: Customer): { recipeId: DishId; servings: number } | null {
  if (customer.pot) return { recipeId: customer.pot.dish, servings: customer.pot.servings };
  if (customer.stage !== 'waiting') return null;
  return { recipeId: customer.order, servings: customer.servings };
}
