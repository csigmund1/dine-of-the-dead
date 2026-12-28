import { isMet, type Guest } from '../../guestBook';
import { silhouette } from '../canvasArt';
import type { Fill, Rect } from '../shelf/pixels';
import { drawOval } from '../dishPicture';
import { mountOf, SHADE, windowIn, type Kit, type MountSize } from './bookArt';

/** A mounted photo of a zombie, or of the shape of one not met yet. */

const WALLS = [
  { wall: '#779abd', floor: '#455f87' },
  { wall: '#9aa67b', floor: '#5a7f3a' },
  { wall: '#d8a741', floor: '#945124' },
  { wall: '#8b9ab1', floor: '#4c545d' },
] as const;
const UNKNOWN = { wall: '#a7a5a3', floor: '#888373', zombie: '#595347' };

const LOOKS = {
  small: { scale: 1, floor: 9, above: 2 },
  large: { scale: 2, floor: 26, above: 5 },
} as const;

/** `i` is the zombie's place in the list; `raised` lifts the photo off the page. */
export function drawPhoto(
  context: CanvasRenderingContext2D,
  fill: Fill,
  kit: Kit,
  guest: Guest,
  i: number,
  size: MountSize,
  card: Rect,
  foot: number,
  raised = false,
): void {
  const mount = mountOf(kit, size, card, foot);
  const { scale, floor, above } = LOOKS[size];
  const met = isMet(guest);
  const { wall, floor: ground } = met ? (WALLS[i % WALLS.length] ?? WALLS[0]) : UNKNOWN;
  const y = card.y - (raised ? 1 : 0);
  const { x: left, y: top, w, h } = windowIn(size, { ...card, y }, foot);
  const shadow = kit.keep(`mount shadow ${size} ${card.w} ${card.h}`, () =>
    silhouette(mount, SHADE),
  );
  context.globalAlpha = 0.3;
  context.drawImage(shadow, card.x + 2, y + (raised ? 4 : 2));
  context.globalAlpha = 1;

  fill(left, top, w, h, wall);
  fill(left, top + h - floor, w, floor, ground);
  if (size === 'large' && met) {
    context.globalAlpha = 0.12;
    for (let x = 8; x < w - 5; x += 15) fill(left + x, top, 6, h - floor, '#f3f6ef');
    context.globalAlpha = 1;
    drawOval(fill, left + w / 2, top + h - 6, 30, 3, '#2a1f33');
  }
  const own = kit.pictures.zombies[guest.id];
  const zombie = met ? own : kit.keep(`unknown ${guest.id}`, () => silhouette(own, UNKNOWN.zombie));
  const [wide, tall] = [zombie.width * scale, zombie.height * scale];
  context.save();
  context.beginPath();
  context.rect(left, top, w, h);
  context.clip();
  // One too tall for the photo keeps its head and loses its feet.
  const stands = Math.max(top + h - above - tall, top + 3);
  context.drawImage(zombie, Math.round(left + w / 2 - wide / 2), stands, wide, tall);
  context.restore();
  context.drawImage(mount, card.x, y);
}
