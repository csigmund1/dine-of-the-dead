import Phaser from 'phaser';
import { BootScene } from './game/scenes/BootScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#120d16',
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: '100%',
    height: '100%',
  },
  scene: [BootScene],
});

// Exposed so browser tests can inspect the running game.
declare global {
  interface Window {
    __game?: Phaser.Game;
  }
}
window.__game = game;
