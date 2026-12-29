import type Phaser from 'phaser';
import { BUBBLE_MS, popBubble, type Bubble, type BubbleKind } from '../sim/frenzy';
import type { GameState } from '../sim/state';
import { floatText } from './floatingText';
import { FRONT_DEPTH, type Point } from './iso';
import type { Motion } from './motion';
import { syncSprites } from './spriteSync';
import type { View } from './view';

/** PROTOTYPE: the bubbles to pop, with placeholder art (docs/plans/core-loop.md, step 1). */

/** A bubble's middle above the zombie's feet, and its radius (world px). */
const ABOVE_FEET = 56;
const RADIUS = 9;
/** How near a press must be, on the screen (px): a finger is wider than a bubble. */
const REACH = 26;
/** It fades over the last part of its time. */
const FADE_MS = 1_000;
const POP_MS = 180;

const COLORS: Record<BubbleKind, number> = { coin: 0xf0cf4e, xp: 0x8fd16a, frenzy: 0xe0554a };
const SIGNS: Record<BubbleKind, string> = { coin: '$', xp: 'XP', frenzy: '!' };

export class FrenzyBubbles {
  private readonly sprites = new Map<number, Phaser.GameObjects.Container>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
  ) {}

  update(state: GameState): void {
    const { frenzy } = state;
    if (!frenzy) return;
    syncSprites(
      this.sprites,
      frenzy.bubbles,
      ({ kind }) => this.draw(kind),
      (sprite, bubble) => {
        const at = this.middleOf(state, bubble);
        if (at) sprite.setPosition(at.x, at.y);
        sprite.setAlpha(Math.min(1, Math.max(0.2, (BUBBLE_MS - bubble.ageMs) / FADE_MS)));
      },
    );
  }

  /** A press here pops the nearest bubble in reach, if there is one. */
  press(state: GameState, world: Point): boolean {
    const p = this.view.worldToScreen(world);
    let nearest: Bubble | undefined;
    let distance = REACH;
    for (const bubble of state.frenzy?.bubbles ?? []) {
      const at = this.screenPos(state, bubble);
      const away = at ? Math.hypot(at.x - p.x, at.y - p.y) : Infinity;
      if (away > distance) continue;
      nearest = bubble;
      distance = away;
    }
    if (!nearest) return false;
    const at = this.middleOf(state, nearest);
    const popped = popBubble(state, nearest.id);
    if (!at || !popped) return false;
    const { coins, xp } = popped;
    floatText(this.scene, this.view, coins ? `+${coins}` : xp ? `+${xp} XP` : 'Frenzy!', at);
    this.burst(nearest.kind, at);
    return true;
  }

  /** Where a bubble is on the screen (also for browser tests). */
  screenPos(state: GameState, bubble: Bubble): Point | null {
    const at = this.middleOf(state, bubble);
    return at && this.view.worldToScreen(at);
  }

  private middleOf(state: GameState, { customerId }: Bubble): Point | null {
    const customer = state.customers.find(({ id }) => id === customerId);
    if (!customer) return null;
    const { foot } = this.motion.drawn(customer);
    return { x: foot.x, y: foot.y - ABOVE_FEET };
  }

  private draw(kind: BubbleKind): Phaser.GameObjects.Container {
    const { add } = this.scene;
    const disc = add.circle(0, 0, RADIUS, COLORS[kind]).setStrokeStyle(2, 0x1a1420);
    const shine = add.circle(-3, -4, 2, 0xffffff, 0.8);
    const sign = add
      .text(0, 0, SIGNS[kind], {
        fontFamily: 'monospace',
        fontSize: kind === 'xp' ? '9px' : '13px',
        fontStyle: 'bold',
        color: '#1a1420',
        resolution: 4,
      })
      .setOrigin(0.5, 0.5);
    return this.view.world(add.container(0, 0, [disc, shine, sign])).setDepth(FRONT_DEPTH);
  }

  private burst(kind: BubbleKind, { x, y }: Point): void {
    const ring = this.view.world(this.scene.add.circle(x, y, RADIUS)).setDepth(FRONT_DEPTH);
    ring.setStrokeStyle(2, COLORS[kind]);
    this.scene.tweens.add({
      targets: ring,
      scale: 2,
      alpha: 0,
      duration: POP_MS,
      onComplete: () => ring.destroy(),
    });
  }
}
