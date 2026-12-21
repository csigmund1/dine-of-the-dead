/** What the sprite preview page shows, worked out from the sprite index (no DOM here). */
import {
  findAnimation,
  type SpriteAnimation,
  type SpriteEntry,
  type SpriteIndex,
} from '../game/spriteIndex';
import { VIP_SPRITES } from '../game/pose';
import type { VipKind } from '../sim/vips';

const VIP_NAMES: Record<VipKind, string> = {
  glutton: 'Glutton',
  'high-roller': 'High Roller',
  'sous-chef': 'Sous-Chef',
  'wandering-chef': 'Wandering Chef',
};

/** The note for a VIP's look: which VIP it is, and that it is in the game. Undefined for others. */
export function vipNote(sprite: string): string | undefined {
  const kind = (Object.keys(VIP_SPRITES) as VipKind[]).find((k) => VIP_SPRITES[k] === sprite);
  return kind ? `VIP: ${VIP_NAMES[kind]}, in the game` : undefined;
}

/**
 * The sprites /sprites.html shows: characters and their animations, drafts included. Static
 * objects (furniture, dishes) belong on /objects.html.
 */
export function characterSprites(index: SpriteIndex): Array<[name: string, entry: SpriteEntry]> {
  return Object.entries(index.sprites).filter(([, entry]) => entry.kind === 'character');
}

/** One animated view: an animation in one drawn facing. */
export interface PreviewView {
  label: string;
  frames: string[];
  fps: number;
}

/** Rows in the order docs/art-style.md lists the animations; others follow by name. */
const ROW_ORDER = ['idle', 'fidget', 'walk', 'walk-carry', 'cook', 'place', 'wait', 'eat'];

/**
 * How long (s) a fidget's preview stands still before playing. Preview only: shorter than the
 * game's random gap (FIDGET_GAP_MS in src/game/pose.ts) so the fidget comes round quickly.
 */
export const FIDGET_PAUSE_S = 2;

export interface PreviewRow {
  /** The animation without direction, e.g. "walk". */
  base: string;
  /** Frames in the animation itself (a fidget's still pause not counted). */
  frameCount: number;
  views: PreviewView[];
}

/**
 * Each animation in the facings that are drawn, in the order SE, SW, NE, NW. The game mirrors SE
 * and NE for SW and NW (src/game/walkerView.ts); those mirrors aren't shown, as they hold nothing
 * new to judge. A sprite without facings shows one view.
 */
export function previewRows(entry: SpriteEntry): PreviewRow[] {
  const rows = new Map<string, PreviewView[]>();
  const idleFrame = (direction: string | null) =>
    findAnimation(entry, 'idle', direction)?.frames[0];
  /** A fidget plays from the standing pose and back to it, so it's shown after a still pause. */
  const playFrames = (anim: SpriteAnimation): string[] => {
    const still = anim.base === 'fidget' ? idleFrame(anim.direction) : undefined;
    if (!still) return anim.frames;
    return [...Array<string>(Math.round(FIDGET_PAUSE_S * anim.fps)).fill(still), ...anim.frames];
  };
  const add = (anim: SpriteAnimation, view: PreviewView) =>
    rows.set(anim.base, [...(rows.get(anim.base) ?? []), view]);
  const order = (a: SpriteAnimation) => ['se', 'sw', 'ne', 'nw'].indexOf(a.direction ?? '');
  const sorted = [...entry.animations].sort((a, b) => order(a) - order(b));
  for (const anim of sorted) {
    const label = anim.direction?.toUpperCase() ?? anim.base;
    add(anim, { label, frames: playFrames(anim), fps: anim.fps });
  }
  const counts = new Map(entry.animations.map((a) => [a.base, a.frames.length]));
  const rank = (base: string) => {
    const i = ROW_ORDER.indexOf(base);
    return i < 0 ? ROW_ORDER.length : i;
  };
  return [...rows]
    .map(([base, views]) => ({ base, frameCount: counts.get(base) ?? 0, views }))
    .sort((a, b) => rank(a.base) - rank(b.base) || a.base.localeCompare(b.base));
}

/** The frame a character's gallery card shows: standing, facing SE if it can. */
export function standingFrame(entry: SpriteEntry): string | undefined {
  const idle =
    findAnimation(entry, 'idle', 'se') ??
    entry.animations.find((a) => a.base === 'idle') ??
    entry.animations[0];
  return idle?.frames[0];
}

/** What the page's URL asks for: the gallery, or one character (and which animation). */
export type PreviewPage =
  { page: 'gallery' } | { page: 'character'; sprite: string; animation: string | null };

/** Reads `?sprite=zombie&anim=walk`; no `sprite` means the gallery. */
export function pageFromSearch(search: string): PreviewPage {
  const params = new URLSearchParams(search);
  const sprite = params.get('sprite');
  if (!sprite) return { page: 'gallery' };
  return { page: 'character', sprite, animation: params.get('anim') };
}

/** The URL query for a character's page, showing `animation`. */
export function characterSearch(sprite: string, animation?: string): string {
  const params = new URLSearchParams({ sprite });
  if (animation) params.set('anim', animation);
  return `?${params}`;
}

/** Which frame of an `count`-frame loop shows after `ms` at `fps`. */
export function frameAt(ms: number, fps: number, count: number): number {
  if (count <= 0) return 0;
  return Math.floor((ms / 1000) * fps) % count;
}
