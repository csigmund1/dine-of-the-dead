import Phaser from 'phaser';
import type { Session } from '../session';
import type { Settings } from '../settings';

const AUTOSAVE_MS = 5000;

export class RestaurantScene extends Phaser.Scene {
  private session!: Session;
  private settings!: Settings;
  private debugText: Phaser.GameObjects.Text | undefined;

  constructor() {
    super('Restaurant');
  }

  init(data: { session: Session; settings: Settings }): void {
    this.session = data.session;
    this.settings = data.settings;
  }

  create(): void {
    if (this.settings.dev) {
      this.debugText = this.add.text(8, 8, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#8fd16a',
      });
    }

    const save = (): void => this.session.save(Date.now());
    this.time.addEvent({ delay: AUTOSAVE_MS, loop: true, callback: save });
    const onHidden = (): void => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', save);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', save);
    });
  }

  update(_time: number, delta: number): void {
    this.session.update(delta);
    if (this.debugText) {
      const { simTimeMs, coins, xp, brains } = this.session.state;
      this.debugText.setText(
        [
          `sim time  ${(simTimeMs / 1000).toFixed(1)}s`,
          `speed     ${this.session.clock.timeScale}x`,
          `coins ${coins}  xp ${xp}  brains ${brains}`,
        ].join('\n'),
      );
    }
  }
}
