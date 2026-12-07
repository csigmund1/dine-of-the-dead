import type Phaser from 'phaser';
import { customerTable, patienceLeft } from '../sim/customers';
import { isStation, type PlacedItem } from '../sim/items';
import type { SimEvent } from '../sim/ledger';
import { cookProgress, isDone, stations, stockedCounters } from '../sim/kitchen';
import type { GameState } from '../sim/state';
import type { Cargo, Worker } from '../sim/workers';
import { depthAt, type Point } from './iso';
import { itemTopY } from './furnitureArt';
import { TEX } from './placeholderArt';
import { setDepthIfChanged, setTextureIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import type { Motion } from './motion';
import { carriedDepth } from './walkerView';

/** Progress bar size in screen px, and its gap above the item's top in world px. */
const BAR = { width: 40, height: 7, gap: 15 };
/** Gap (world px) between a counter's top and its servings label. */
const LABEL_GAP = 12;
const CARGO_TEXTURE: Record<Cargo['kind'], string> = {
  pot: TEX.pot,
  serving: TEX.bowl,
  plates: TEX.dirtyPlate,
};

/** How far (screen px) and how long (ms) a payment amount floats up before fading. */
const FLOAT_RISE = 28;
const FLOAT_MS = 1000;
/** Height (world px) of a figure's head above its feet, for the patience bar. */
const HEAD_HEIGHT = 44;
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

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
    /** Where a worker's hands hold its load this frame, from its feet (WorkerFigures.hands). */
    private readonly hands: (workerId: number) => Point,
  ) {
    this.bars = view.screen(scene.add.graphics());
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
        const p = aboveItem(item, -4);
        const texture = props.get(item.id);
        if (texture) setTextureIfChanged(sprite, texture);
        sprite.setPosition(p.x, p.y);
        setDepthIfChanged(sprite, depthAt(itemFoot(item)) + 0.5);
      },
    );

    // In a worker's hands: a whole pot, one bowl for a zombie, or dirty plates for the sink.
    syncSprites(
      this.carrySprites,
      state.workers.filter((w): w is Worker & { carrying: Cargo } => w.carrying !== null),
      () => this.worldImage(TEX.pot),
      (sprite, worker) => {
        const { foot, depth } = this.motion.drawn(state, worker);
        const hands = this.hands(worker.id);
        setTextureIfChanged(sprite, CARGO_TEXTURE[worker.carrying.kind]);
        sprite.setPosition(foot.x + hands.x, foot.y + hands.y);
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
        const p = this.view.worldToScreen(aboveItem(item, LABEL_GAP));
        label.setText(`×${item.dish?.servings ?? 0}`).setPosition(p.x, p.y);
      },
    );

    // Progress bars over stations with an unfinished dish; patience bars over waiting zombies.
    this.bars.clear();
    for (const station of stations(state)) {
      if (!station.job || isDone(station.job)) continue;
      this.drawBar(aboveItem(station, BAR.gap), cookProgress(station.job), BAR_COLORS.good);
    }
    for (const customer of state.customers) {
      if (customer.stage !== 'waiting') continue;
      const { foot } = this.motion.drawn(state, customer);
      const left = patienceLeft(customer.waitedMs);
      this.drawBar({ x: foot.x, y: foot.y - HEAD_HEIGHT - BAR.gap / 2 }, left, patienceColor(left));
    }
  }

  /** The load a worker carries, by worker id (for browser tests). */
  carried(workerId: number): Phaser.GameObjects.Image | undefined {
    return this.carrySprites.get(workerId);
  }

  /** Floats "+N" over each zombie that paid during the ticks this frame ran. */
  private showPayments(state: GameState, events: readonly SimEvent[]): void {
    for (const event of events) {
      if (event.kind !== 'paid') continue;
      const customer = state.customers.find((c) => c.id === event.customerId);
      if (!customer) continue; // already out of the door
      const { foot } = this.motion.drawn(state, customer);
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
 * The texture drawn on top of each item that has something on it, by item id: food on a stocked
 * counter, a finished pot on a station, a meal in front of an eating zombie, or dirty plates.
 */
function propTextures(state: GameState): Map<number, string> {
  const props = new Map<number, string>();
  for (const item of state.items) {
    if (item.kind === 'counter' && item.dish) props.set(item.id, TEX.bowl);
    if (isStation(item) && item.job && isDone(item.job)) props.set(item.id, TEX.pot);
    if (item.kind === 'table' && item.dirtyPlates > 0) props.set(item.id, TEX.dirtyPlate);
  }
  for (const customer of state.customers) {
    if (customer.stage !== 'eating') continue;
    const table = customerTable(state, customer);
    if (table) props.set(table.id, TEX.bowl);
  }
  return props;
}
