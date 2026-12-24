import type Phaser from 'phaser';
import type { Customer } from '../sim/customers';
import type { Direction } from '../sim/grid';
import type { GameState } from '../sim/state';
import type { Point } from './iso';
import type { Motion } from './motion';
import { TEX } from './placeholderArt';
import type { ZombieSprite } from './pose';
import { setDepthIfChanged, setLookIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import { frontDepth, FIGURE_FACING, pointFacing, type FigureView } from './walkerView';

/** The look with a loudspeaker on its chest. */
const DJ: ZombieSprite = 'zombie-dj';

/** The middle of the DJ's speaker cone from his feet (world px), per drawn view. */
export const SPEAKER: Record<FigureView, Point> = {
  se: { x: 5, y: -20 },
  ne: { x: 6, y: -25 },
};

/** How long each picture of the pulse shows, and the rest (in pictures) before the next pulse. */
const BEAT_MS = 180;
const REST_BEATS = 2;

/** Which picture of the pulse (texture) shows at `nowMs`, or null in the rest between two pulses. */
export function waveAt(nowMs: number): string | null {
  const beat = Math.floor(nowMs / BEAT_MS) % (TEX.soundWaves.length + REST_BEATS);
  return TEX.soundWaves[beat] ?? null;
}

/** Where the waves start, from the DJ's feet, and how their picture (drawn for SE) is mirrored. */
export function wavesFrom(facing: Direction): { at: Point; flipX: boolean; flipY: boolean } {
  const { view, flipX } = FIGURE_FACING[facing];
  return { at: pointFacing(SPEAKER, facing), flipX, flipY: view === 'ne' };
}

/** Sound waves pulsing out of the DJ's speaker, the way he faces; behind him when he faces away. */
export class SoundWaves {
  private readonly waves = new Map<number, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
    /** The sprite each zombie is drawn with. */
    private readonly spriteOf: (customer: Customer) => ZombieSprite,
  ) {}

  /** Call once per frame. */
  update(state: GameState): void {
    const wave = waveAt(this.scene.time.now);
    syncSprites(
      this.waves,
      state.customers.filter((customer) => this.spriteOf(customer) === DJ),
      () => this.view.world(this.scene.add.image(0, 0, TEX.soundWaves[0])),
      (image, customer) => {
        image.setVisible(wave !== null);
        if (wave === null) return;
        const { foot, depth } = this.motion.drawn(customer);
        const { at, flipX, flipY } = wavesFrom(customer.facing);
        setLookIfChanged(image, { texture: wave });
        image.setFlip(flipX, flipY).setPosition(foot.x + at.x, foot.y + at.y);
        setDepthIfChanged(image, frontDepth(depth, customer.facing));
      },
    );
  }

  /** The waves of a customer by id, if it is the DJ (for browser tests). */
  image(id: number): Phaser.GameObjects.Image | undefined {
    return this.waves.get(id);
  }
}
