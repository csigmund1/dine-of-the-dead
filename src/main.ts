import Phaser from 'phaser';
import { RestaurantScene } from './game/scenes/RestaurantScene';
import { Session } from './game/session';
import { readSettings } from './game/settings';
import { localSaveStore, presetStore } from './game/storage';

const settings = readSettings(window.location.search);
const store = settings.preset ? presetStore(settings.preset) : localSaveStore;
const session = new Session(store, {
  timeScale: settings.timeScale,
  forcedKind: settings.vip,
  frenzy: settings.frenzy,
  nowMs: Date.now(),
});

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
});
game.scene.add('Restaurant', RestaurantScene, true, { session, settings });

// Exposed so browser tests can inspect the running game.
declare global {
  interface Window {
    __game?: Phaser.Game;
    __session?: Session;
  }
}
window.__game = game;
window.__session = session;
