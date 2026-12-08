import Phaser from 'phaser';
import type { Session } from './session';

const AUTOSAVE_MS = 5000;

/** Saves every few seconds and whenever the page is hidden or closed, until the scene shuts down. */
export function startAutosave(scene: Phaser.Scene, session: Session): void {
  const save = (): void => session.save(Date.now());
  scene.time.addEvent({ delay: AUTOSAVE_MS, loop: true, callback: save });
  const onHidden = (): void => {
    if (document.visibilityState === 'hidden') save();
  };
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('pagehide', save);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    document.removeEventListener('visibilitychange', onHidden);
    window.removeEventListener('pagehide', save);
  });
}
