import type Phaser from 'phaser';
import type { View } from './view';

/** A small "×N" over the world, in screen space so it stays crisp at any zoom. */
export const newCountLabel = (scene: Phaser.Scene, view: View): Phaser.GameObjects.Text =>
  view.screen(
    scene.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#e8e2d6',
      backgroundColor: '#1a1420cc',
      padding: { x: 3, y: 1 },
    }),
  );

export const countText = (count: number): string => `×${count}`;
