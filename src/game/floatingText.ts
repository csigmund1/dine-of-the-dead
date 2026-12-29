import type Phaser from 'phaser';
import type { Point } from './iso';
import type { View } from './view';

/** How far (screen px) and how long (ms) the words float up before they are gone. */
const FLOAT_RISE = 28;
const FLOAT_MS = 1000;

/** Words such as "+5" that float up from a point in the world and fade. */
export function floatText(scene: Phaser.Scene, view: View, text: string, at: Point): void {
  const p = view.worldToScreen(at);
  const label = view.screen(
    scene.add
      .text(p.x, p.y, text, {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f2d060',
        stroke: '#1a1420',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1),
  );
  scene.tweens.add({
    targets: label,
    y: p.y - FLOAT_RISE,
    alpha: 0,
    duration: FLOAT_MS,
    onComplete: () => label.destroy(),
  });
}
