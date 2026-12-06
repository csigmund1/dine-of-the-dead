import type Phaser from 'phaser';
import { PATIENCE_MS, payment, tableBeside, type Customer } from '../sim/customers';
import { ofKind, type PlacedItem } from '../sim/items';
import { itemOfKindById } from '../sim/occupancy';
import { cookProgress, isDone, stockedCounters } from '../sim/kitchen';
import type { GameState } from '../sim/state';
import type { Worker } from '../sim/workers';
import { depthAt, type Point } from './iso';
import { itemTopY, TEX } from './placeholderArt';
import { setTextureIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import { walkerFoot } from './walkerView';

/** Height (world px) at which a carried pot is held: in the worker's hands, in front of the body. */
const CARRY_HEIGHT = 5;
/** Progress bar size in screen px, and its gap above the item's top in world px. */
const BAR = { width: 40, height: 7, gap: 10 };
/** Gap (world px) between a counter's top and its servings label. */
const LABEL_GAP = 8;
/** How far (screen px) and how long (ms) a payment amount floats up before fading. */
const FLOAT_RISE = 28;
const FLOAT_MS = 1000;
/** Height (world px) of a figure's head above its feet, for the patience bar. */
const HEAD_HEIGHT = 18;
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
  /** Each customer's stage last frame, to spot the moment it pays. */
  private lastStages = new Map<number, Customer['stage']>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
  ) {
    this.bars = view.screen(scene.add.graphics());
  }

  /** `itemFoot` gives where an item is drawn right now (it may be mid-drag). */
  update(state: GameState, itemFoot: (item: PlacedItem) => Point): void {
    const stocked = stockedCounters(state);
    const stoves = state.items.filter(ofKind('stove'));
    const aboveItem = (item: PlacedItem, gap: number): Point => {
      const foot = itemFoot(item);
      return { x: foot.x, y: foot.y - itemTopY(item.kind) - gap };
    };

    // What sits on top of items: food on counters, finished pots, meals and dirty plates.
    const props = propTextures(state);
    syncSprites(
      this.propSprites,
      state.items.filter((item) => props.has(item.id)),
      () => this.worldImage(TEX.bowl),
      (sprite, item) => {
        const p = aboveItem(item, -3);
        setTextureIfChanged(sprite, props.get(item.id) ?? TEX.bowl);
        sprite.setPosition(p.x, p.y).setDepth(depthAt(itemFoot(item)) + 0.5);
      },
    );

    // In a worker's hands: a whole pot for a counter, or one bowl for a zombie.
    syncSprites(
      this.carrySprites,
      state.workers.filter((w): w is Worker & { carrying: object } => w.carrying !== null),
      () => this.worldImage(TEX.pot),
      (sprite, worker) => {
        const foot = walkerFoot(state, worker);
        setTextureIfChanged(sprite, worker.task?.kind === 'serve' ? TEX.bowl : TEX.pot);
        sprite.setPosition(foot.x, foot.y - CARRY_HEIGHT).setDepth(depthAt(foot) + 0.5);
      },
    );

    this.showPayments(state);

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
        const p = this.view.worldToScreen(aboveItem(item, LABEL_GAP));
        label.setText(`×${item.dish?.servings ?? 0}`).setPosition(p.x, p.y);
      },
    );

    // Progress bars over stoves with an unfinished dish; patience bars over waiting zombies.
    this.bars.clear();
    for (const stove of stoves) {
      if (!stove.job || isDone(stove.job)) continue;
      this.drawBar(aboveItem(stove, BAR.gap), cookProgress(stove.job), BAR_COLORS.good);
    }
    for (const customer of state.customers) {
      if (customer.stage !== 'waiting') continue;
      const foot = walkerFoot(state, customer);
      const left = Math.max(0, 1 - customer.waitedMs / PATIENCE_MS);
      this.drawBar({ x: foot.x, y: foot.y - HEAD_HEIGHT - BAR.gap / 2 }, left, patienceColor(left));
    }
  }

  /** Floats "+N" over each zombie as it pays (the moment it stops eating). */
  private showPayments(state: GameState): void {
    for (const customer of state.customers) {
      if (this.lastStages.get(customer.id) === 'eating' && customer.stage === 'leaving') {
        const foot = walkerFoot(state, customer);
        const amount = payment(customer.order, customer.waitedMs);
        this.floatText(`+${amount}`, { x: foot.x, y: foot.y - HEAD_HEIGHT });
      }
    }
    this.lastStages = new Map(state.customers.map((c) => [c.id, c.stage]));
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
 * The texture drawn on top of each item that has something on it, by item id: food on a stocked
 * counter, a finished pot on a stove, a meal in front of an eating zombie, or dirty plates.
 */
function propTextures(state: GameState): Map<number, string> {
  const props = new Map<number, string>();
  for (const item of state.items) {
    if (item.kind === 'counter' && item.dish) props.set(item.id, TEX.bowl);
    if (item.kind === 'stove' && item.job && isDone(item.job)) props.set(item.id, TEX.pot);
    if (item.kind === 'table' && item.dirtyPlates > 0) props.set(item.id, TEX.dirtyPlate);
  }
  for (const customer of state.customers) {
    if (customer.stage !== 'eating') continue;
    const chair = itemOfKindById(state, customer.chairId, 'chair');
    const table = chair && tableBeside(state, chair.tile);
    if (table) props.set(table.id, TEX.bowl);
  }
  return props;
}
