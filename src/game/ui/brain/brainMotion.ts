import {
  SKILL_NODES,
  skillNode,
  STEM,
  type Lobe,
  type LinkEnd,
  type NodeId,
} from '../../../sim/skillNodes';
import { clamp, easeInOut, lerp, towards } from '../easing';
import { lobeView, showsCells, wholeView, type BrainLayout, type Camera } from './camera';
import { route } from './places';

/** What the brain screen is doing: opening, where the camera is, a strike on its way. No drawing. */

/** The eyes close, and the brain comes out of the dark. They open again faster. */
const OPEN_MS = 1200;
const CLOSE_MS = 750;
/** The nerves grow out from the stem, one after the other. */
const NERVE_MS = 32;
const ALL_GROWN = 20;
const LABEL_MS = 150;
/** Going into a lobe or back out is one slow movement; everything else follows the hand. */
const GLIDE_MS = 620;
const FOLLOW_MS = 80;
/** A thought: how long it takes over one nerve, and the wait before the next. */
const THOUGHT_MS = 170;
const THOUGHT_REST_MS = 1500;

/** Lightning on its way to a node that was just bought, and what it does there. */
export interface Strike {
  id: NodeId;
  big: boolean;
  /** Where it runs: all the way from the stem for a big node, the last bit for the others. */
  path: LinkEnd[];
  ms: number;
  /** When it arrives, and when everything is still again. */
  landsMs: number;
  endsMs: number;
}
export const hasLanded = ({ ms, landsMs }: Strike): boolean => ms >= landsMs;

/** A light that runs along the nerves. */
export interface Thought {
  path: LinkEnd[];
  t: number;
}

export class BrainMotion {
  isOpen = false;
  /** From 0, eyes open, to 1, all of it on screen. */
  shown = 0;
  /** How many nerves from the stem have grown. */
  grown = 0;
  /** How far the label at the foot is up. */
  label = 0;
  camera: Camera = { x: 0, y: 0, zoom: 1 };
  /** Where the camera is going. */
  target: Camera = this.camera;
  strike: Strike | null = null;
  thought: Thought | null = null;
  /** For what repeats: the swell, the light on a ring. */
  ms = 0;
  private glide: { from: Camera; t: number } | null = null;
  private restMs = 0;

  show(layout: BrainLayout): void {
    this.isOpen = true;
    this.shown = 0;
    this.grown = 0;
    this.label = 0;
    this.strike = null;
    this.thought = null;
    this.jumpTo(wholeView(layout));
  }

  close(): void {
    this.isOpen = false;
    this.strike = null;
    this.thought = null;
  }

  /** Whether it is all there, and answers. */
  get ready(): boolean {
    return this.isOpen && this.shown >= 1;
  }

  // --- The camera ---

  jumpTo(camera: Camera): void {
    this.glide = null;
    this.camera = camera;
    this.target = camera;
  }

  /** Follows quickly, as after a turn of the wheel. */
  moveTo(camera: Camera): void {
    this.glide = null;
    this.target = camera;
  }

  goToLobe(layout: BrainLayout, lobe: Lobe): void {
    this.glideTo(lobeView(layout, lobe));
  }
  goToWhole(layout: BrainLayout): void {
    this.glideTo(wholeView(layout));
  }

  private glideTo(camera: Camera): void {
    this.target = camera;
    this.glide = { from: this.camera, t: 0 };
  }

  // --- Buying ---

  strikeAt(id: NodeId, owned: ReadonlySet<LinkEnd>): void {
    const big = skillNode(id).size === 'big';
    const path = route(id, (n) => owned.has(n));
    const landsMs = big ? 900 : 260;
    this.thought = null;
    this.strike = {
      id,
      big,
      path: big ? path : path.slice(-3),
      ms: 0,
      landsMs,
      endsMs: landsMs + (big ? 1300 : 700),
    };
  }

  // --- Time ---

  /** Moves on by `ms`. `still` makes every change at once. */
  step(
    ms: number,
    layout: BrainLayout,
    { owned, wantsLabel, still }: { owned: readonly NodeId[]; wantsLabel: boolean; still: boolean },
  ): void {
    this.ms += ms;
    const by = (whole: number) => (still ? Infinity : ms / whole);
    this.shown = towards(this.shown, this.isOpen ? 1 : 0, by(this.isOpen ? OPEN_MS : CLOSE_MS));
    if (!this.isOpen) this.grown = 0;
    else if (this.shown >= 1) this.grown = still ? Infinity : this.grown + ms / NERVE_MS;
    this.moveCamera(ms, still);
    const label = wantsLabel || showsCells(layout, this.camera) ? 1 : 0;
    this.label = towards(this.label, label, by(LABEL_MS));
    if (still) {
      this.strike = null;
      this.thought = null;
      return;
    }
    if (this.strike) {
      this.strike.ms += ms;
      if (this.strike.ms >= this.strike.endsMs) this.strike = null;
    }
    this.think(ms, owned);
  }

  private moveCamera(ms: number, still: boolean): void {
    const { camera: from, target: to } = this;
    if (still) return this.jumpTo(to);
    if (this.glide) {
      this.glide.t += ms / GLIDE_MS;
      if (this.glide.t >= 1) this.jumpTo(to);
      else this.camera = between(this.glide.from, to, easeInOut(clamp(this.glide.t)));
      return;
    }
    if (from === to) return;
    const there =
      Math.hypot(from.x - to.x, from.y - to.y) * to.zoom < 0.4 &&
      Math.abs(from.zoom / to.zoom - 1) < 0.002;
    const t = 1 - Math.exp(-ms / FOLLOW_MS);
    this.camera = there
      ? to
      : {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          zoom: lerp(from.zoom, to.zoom, t),
        };
  }

  /** Now and then a thought runs along what is awake, or glimmers in what sleeps. */
  private think(ms: number, owned: readonly NodeId[]): void {
    const { thought } = this;
    if (thought) {
      thought.t += ms / (THOUGHT_MS * (thought.path.length - 1));
      if (thought.t < 1) return;
      this.thought = null;
      this.restMs = THOUGHT_REST_MS;
      return;
    }
    if (this.strike || this.grown < ALL_GROWN) return;
    this.restMs -= ms;
    if (this.restMs > 0) return;
    const pick = Math.floor(this.ms);
    const awake = pick % 3 > 0 ? owned[pick % owned.length] : undefined;
    const asleep = SKILL_NODES[pick % SKILL_NODES.length];
    const path = awake
      ? route(awake, (id) => id === STEM || owned.some((own) => own === id))
      : route(asleep?.id ?? STEM, () => true).slice(0, 5);
    if (path.length > 1) this.thought = { path, t: 0 };
  }
}

/** The zoom runs evenly, and the middle follows it, so nothing swings out on the way. */
export function between(from: Camera, to: Camera, t: number): Camera {
  const ratio = to.zoom / from.zoom;
  const zoom = from.zoom * ratio ** t;
  const part =
    Math.abs(ratio - 1) < 0.01 ? t : (1 / from.zoom - 1 / zoom) / (1 / from.zoom - 1 / to.zoom);
  return { x: lerp(from.x, to.x, part), y: lerp(from.y, to.y, part), zoom };
}
