import type Phaser from 'phaser';
import type { Customer } from '../sim/customers';
import type { SimEvent } from '../sim/ledger';
import type { GameState } from '../sim/state';
import { FRONT_DEPTH, type Point } from './iso';
import type { Motion } from './motion';
import { TEX } from './placeholderArt';
import type { View } from './view';

/** How far (screen px) and how long (ms) a payment amount floats up before fading. */
const FLOAT_RISE = 28;
const FLOAT_MS = 1000;
/** Height (world px) of a figure's head above its feet, where its payment shows. */
const HEAD_HEIGHT = 44;

/** The High Roller's burst: how many coins fly up, and how (world px and seconds, up is 270°). */
const BURST_COINS = 16;
const BURST: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig = {
  emitting: false, // only when told to (explode)
  angle: { min: 225, max: 315 },
  speed: { min: 70, max: 140 },
  gravityY: 320,
  lifespan: { min: 800, max: 1100 },
  alpha: { start: 1, end: 0, ease: 'Cubic.easeIn' },
};

/** Shows zombies paying: "+N" floating over each one, and a burst of gold coins for a High Roller. */
export class Payments {
  private readonly coins: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
  ) {
    this.coins = view.world(scene.add.particles(0, 0, TEX.coin, BURST)).setDepth(FRONT_DEPTH);
  }

  /** `events` are what the sim reported this frame. */
  show(state: GameState, events: readonly SimEvent[]): void {
    for (const event of events) {
      if (event.kind !== 'paid') continue;
      const customer = state.customers.find((c) => c.id === event.customerId);
      if (!customer) continue; // already out of the door
      const head = this.headOf(customer);
      this.floatText(`+${event.amount}`, head);
      if (customer.kind === 'high-roller') this.coins.explode(BURST_COINS, head.x, head.y);
    }
  }

  /** How many burst coins are in the air (for browser tests). */
  get coinsFlying(): number {
    return this.coins.getAliveParticleCount();
  }

  private headOf(customer: Customer): Point {
    const { foot } = this.motion.drawn(customer);
    return { x: foot.x, y: foot.y - HEAD_HEIGHT };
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
}
