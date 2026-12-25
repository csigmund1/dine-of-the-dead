import { SPRITES_URL } from '../spriteIndex';
import { loadPicture, picture, trimmed, type Art } from './canvasArt';

interface Atlas {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
}

/** Frames of one of the game's packed sprites as pictures of their own, without the empty border. */
export async function loadFrames<K extends string>(
  sprite: string,
  names: readonly K[],
  frameOf: (name: K) => string,
): Promise<Record<K, Art>> {
  const [sheet, atlas] = await Promise.all([
    loadPicture(`${SPRITES_URL}/${sprite}.png`),
    fetch(`${SPRITES_URL}/${sprite}.json`).then((reply) => reply.json() as Promise<Atlas>),
  ]);
  const cut = (name: K): Art => {
    const found = atlas.frames[frameOf(name)];
    if (!found) throw new Error(`${sprite} has no frame ${frameOf(name)}`);
    const { x, y, w, h } = found.frame;
    return trimmed(picture(w, h, (context) => context.drawImage(sheet, -x, -y)));
  };
  return Object.fromEntries(names.map((name) => [name, cut(name)])) as Record<K, Art>;
}
