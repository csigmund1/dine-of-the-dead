import Phaser from 'phaser';
import { GAME_TITLE } from '../../sim/constants';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, GAME_TITLE, {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#8fd16a',
      })
      .setOrigin(0.5);
  }
}
