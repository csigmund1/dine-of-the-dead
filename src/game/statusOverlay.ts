import type Phaser from 'phaser';
import type { PlacedItem } from '../sim/items';
import { cookProgress, isDone, stockedCounters } from '../sim/kitchen';
import type { GameState } from '../sim/state';
import type { Worker } from '../sim/workers';
import { depthAt, type Point } from './iso';
import { itemTopY, TEX } from './placeholderArt';
import { syncSprites } from './spriteSync';
import type { View } from './view';
import { workerFoot } from './workerView';

/** Height (world px) at which a carried pot is held: in the worker's hands, in front of the body. */
const CARRY_HEIGHT = 5;
/** Progress bar size in screen px, and its gap above the item's top in world px. */
const BAR = { width: 40, height: 7, gap: 10 };
/** Gap (world px) between a counter's top and its servings label. */
const LABEL_GAP = 8;

/**
 * Shows what the kitchen is doing: pots and food drawn in the world, plus screen-space progress
 * bars and serving counts (screen space keeps small text and bars crisp at any zoom).
 */
export class StatusOverlay {
  private readonly propSprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly carrySprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly servingLabels = new Map<number, Phaser.GameObjects.Text>();
  private readonly bars: Phaser.GameObjects.Graphics;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
  ) {
    this.bars = view.screen(scene.add.graphics());
  }

  /** `itemFoot` gives where an item is drawn right now (it may be mid-drag). */
  update(state: GameState, itemFoot: (item: PlacedItem) => Point): void {
    const stocked = stockedCounters(state);
    const readyPots = state.items.filter((i) => i.job && isDone(i.job));
    const aboveItem = (item: PlacedItem, gap: number): Point => {
      const foot = itemFoot(item);
      return { x: foot.x, y: foot.y - itemTopY(item.kind) - gap };
    };

    // Food: a bowl on stocked counters, a pot on stoves with a finished dish.
    syncSprites(
      this.propSprites,
      [...stocked, ...readyPots],
      (item) => this.worldImage(item.kind === 'counter' ? TEX.bowl : TEX.pot),
      (sprite, item) => {
        const p = aboveItem(item, -3);
        sprite.setPosition(p.x, p.y).setDepth(depthAt(itemFoot(item)) + 0.5);
      },
    );

    syncSprites(
      this.carrySprites,
      state.workers.filter((w): w is Worker & { carrying: object } => w.carrying !== null),
      () => this.worldImage(TEX.pot),
      (sprite, worker) => {
        const foot = workerFoot(worker);
        sprite.setPosition(foot.x, foot.y - CARRY_HEIGHT).setDepth(depthAt(foot) + 0.5);
      },
    );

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

    // Progress bars over stoves with an unfinished dish.
    const g = this.bars.clear();
    for (const stove of state.items) {
      if (!stove.job || isDone(stove.job)) continue;
      const p = this.view.worldToScreen(aboveItem(stove, BAR.gap));
      const x = Math.round(p.x - BAR.width / 2);
      const y = Math.round(p.y - BAR.height);
      g.fillStyle(0x1a1420).fillRect(x - 1, y - 1, BAR.width + 2, BAR.height + 2);
      g.fillStyle(0x433650).fillRect(x, y, BAR.width, BAR.height);
      const filled = Math.round(BAR.width * cookProgress(stove.job));
      if (filled > 0) g.fillStyle(0x8fd16a).fillRect(x, y, filled, BAR.height);
    }
  }

  private worldImage(texture: string): Phaser.GameObjects.Image {
    return this.view.world(this.scene.add.image(0, 0, texture).setOrigin(0.5, 1));
  }
}
