import './brain.css';
import {
  LOBE_NAMES,
  LOBES,
  SKILL_NODES,
  STEM,
  type LinkEnd,
  type Lobe,
  type NodeId,
} from '../../../sim/skillNodes';
import { BRAIN_FOLDS_URL, hudImageUrl } from '../../artUrls';
import { countOf } from '../../format';
import type { Point } from '../../iso';
import { fillOn, loadPicture, picture, type Art } from '../canvasArt';
import { contextOf, el } from '../dom';
import { clamp } from '../easing';
import { HitLayer } from '../hitLayer';
import { INK } from '../shelf/pixels';
import { Tags } from '../tags';
import { BrainMotion, hasLanded } from './brainMotion';
import type { BrainStatus } from './brainWords';
import {
  brainLayout,
  broughtIntoView,
  closer,
  further,
  held,
  showsCells,
  wholeView,
  type BrainLayout,
} from './camera';
import { drawCloseUp } from './closeUp';
import { growCracks, type Crack } from './cracks';
import { appearing, drawEyelids, eyesShut } from './eyelids';
import { isFlesh, paintFlesh, patches, readFolds, type Folds, type Ripple } from './flesh';
import { drawFront, frontRects, labelText, type FrontActions } from './front';
import { Handling } from './handling';
import { LOBE_SIDE, placeOf } from './places';
import type { Scene } from './scene';
import { shudder, wakingBy } from './strike';
import { passing } from './thoughts';
import { drawWholeBrain } from './wholeBrain';

export interface BrainActions {
  onBuyNode: (id: NodeId) => void;
  onResetBrain: () => void;
}

interface Pictures {
  folds: Folds;
  /** The shelf's brain, beside the count. */
  brain: Art;
}

/** At rest the flesh swells once in this many pictures, at twelve a second like the zombies. */
const SWELL = { every: 56, lasts: 34, frameMs: 83 };
const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/**
 * The skill tree: your eyes close, and in the dark there is your brain. It starts whole; a press on
 * one of its four parts goes closer, where the nodes are. Everything is drawn on one canvas that
 * fills the window, with real buttons over what can be pressed (hitLayer.ts).
 */
export class BrainView {
  private readonly canvas = el('canvas', { className: 'brain-canvas', 'aria-hidden': 'true' });
  private readonly dialog = el('div', {
    className: 'brain on-picture',
    role: 'dialog',
    'aria-label': 'Brain',
    tabindex: '-1',
  });
  private readonly words = el('p', { className: 'visually-hidden', 'aria-live': 'polite' });
  private readonly hits: HitLayer;
  private readonly motion = new BrainMotion();
  private readonly handling: Handling;
  private readonly stillness = window.matchMedia('(prefers-reduced-motion: reduce)');
  private pictures: Pictures | null = null;
  private layout: BrainLayout | null = null;
  /** The window's size it is for. */
  private window = '';
  private readonly cracks = new Map<LinkEnd, readonly Crack[]>();
  /** The brain itself as last drawn, and its pixels. */
  private flesh: { art: Art; image: ImageData } | null = null;
  private selected: NodeId | null = null;
  /** Reset was pressed: the label asks whether to, or says why not. */
  private resetting = false;
  /** The node being paid for, until it is owned. */
  private buying: NodeId | null = null;
  private lastMs = 0;
  /** What each was last drawn from, to draw it again only when that has changed. */
  private drawn = '';
  private drawnFlesh = '';
  private returnFocus: HTMLElement | null = null;

  constructor(
    private readonly parent: HTMLElement,
    private readonly actions: BrainActions,
  ) {
    this.dialog.append(this.words);
    this.hits = new HitLayer(this.dialog);
    this.handling = new Handling(this.dialog, this.motion, () =>
      this.motion.ready ? this.layout : null,
    );
    this.dialog.addEventListener('click', this.onClick);
    window.addEventListener('keydown', this.onKey);
    void this.load();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.handling.destroy();
    this.canvas.remove();
    this.dialog.remove();
  }

  private async load(): Promise<void> {
    const [folds, brain] = await Promise.all([
      loadPicture(BRAIN_FOLDS_URL),
      loadPicture(hudImageUrl('brain')),
    ]);
    const data = contextOf(folds).getImageData(0, 0, folds.width, folds.height);
    this.pictures = { folds: readFolds(data), brain };
  }

  show(): void {
    if (this.motion.isOpen) return;
    this.motion.show(this.fitted());
    this.unpick();
    this.returnFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.parent.append(this.canvas, this.dialog);
    this.dialog.focus({ preventScroll: true });
  }

  /** Gives the game back at once, while the eyes are still opening. */
  close(): void {
    if (!this.motion.isOpen) return;
    this.motion.close();
    this.handling.letGo();
    this.buying = null;
    this.unpick();
    if (this.dialog.contains(document.activeElement)) this.returnFocus?.focus();
    this.dialog.remove();
  }

  /** Moves and draws it; called every frame. */
  update(status: BrainStatus, nowMs: number): void {
    const ms = clamp(nowMs - this.lastMs, 0, 50);
    this.lastMs = nowMs;
    const { motion, pictures } = this;
    if (!pictures || (!motion.isOpen && motion.shown <= 0)) return;
    const layout = this.fitted();
    this.finishBuying(status);
    motion.step(ms, layout, {
      owned: status.owned,
      wantsLabel: this.resetting,
      still: this.stillness.matches,
    });
    if (!motion.isOpen && motion.shown <= 0) {
      this.canvas.remove();
      this.drawn = '';
      return;
    }
    if (!showsCells(layout, motion.target)) this.selected = null;
    this.draw(pictures, layout, status);
  }

  /** The layout for the window as it is now; the camera keeps its place when that changes. */
  private fitted(): BrainLayout {
    const { innerWidth, innerHeight } = window;
    const size = `${innerWidth} ${innerHeight}`;
    const old = this.layout;
    if (old && size === this.window) return old;
    this.window = size;
    const layout = brainLayout(innerWidth, innerHeight);
    const { target } = this.motion;
    const wasWhole = !old || !showsCells(old, target);
    this.motion.jumpTo(
      wasWhole
        ? wholeView(layout)
        : held(layout, { ...target, zoom: Math.max(target.zoom, layout.cells) }),
    );
    this.layout = layout;
    return layout;
  }

  // --- What the player does ---

  private unpick(): void {
    this.selected = null;
    this.resetting = false;
  }

  private pick(id: NodeId): void {
    this.selected = id;
    this.resetting = false;
  }

  private goToLobe(lobe: Lobe): void {
    this.unpick();
    if (this.layout) this.motion.goToLobe(this.layout, lobe);
  }

  private goToWhole(): void {
    this.unpick();
    if (this.layout) this.motion.goToWhole(this.layout);
  }

  private goFurther(): void {
    if (!this.layout) return;
    const next = further(this.layout, this.motion.target);
    if (showsCells(this.layout, next)) this.motion.moveTo(next);
    else this.goToWhole();
  }

  private readonly front: FrontActions = {
    onClose: () => this.close(),
    onCloser: () => {
      if (this.layout) this.motion.moveTo(closer(this.layout, this.motion.target));
    },
    onFurther: () => this.goFurther(),
    onBuy: (id) => {
      this.buying = id;
      this.actions.onBuyNode(id);
    },
    onAskReset: () => {
      this.selected = null;
      this.resetting = true;
    },
    onReset: () => {
      this.unpick();
      this.actions.onResetBrain();
    },
    onKeep: () => this.unpick(),
  };

  /** The lightning runs once the node is the player's. */
  private finishBuying({ owned }: BrainStatus): void {
    const { buying } = this;
    if (!buying || !owned.includes(buying)) return;
    this.buying = null;
    if (this.stillness.matches) return;
    this.motion.strikeAt(buying, new Set([STEM, ...owned.filter((id) => id !== buying)]));
  }

  /** A press on the brain itself puts away what the label shows. */
  private readonly onClick = (event: MouseEvent): void => {
    if (event.target !== this.dialog || !this.layout) return;
    if (event.clientY / this.layout.scale < this.layout.label.y) this.unpick();
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.motion.isOpen || event.defaultPrevented || !this.layout) return;
    const { key } = event;
    const near = showsCells(this.layout, this.motion.target);
    const arrow = ARROWS[key];
    if (key === 'Escape') {
      if (this.selected || this.resetting) this.unpick();
      else if (near) this.goToWhole();
      else this.close();
    } else if (!this.motion.ready) return;
    else if (key === '+' || key === '=') this.front.onCloser();
    else if (key === '-') this.goFurther();
    else if (key === '0') this.goToWhole();
    else if (arrow && near) this.pickTowards(arrow);
    else if (arrow) this.focusLobe(arrow);
    else return;
    event.preventDefault();
  };

  /** The nearest node that way, straight ahead rather than off to the side. */
  private pickTowards(way: Point): void {
    if (!this.layout) return;
    const from = placeOf(this.selected ?? STEM);
    let best: { id: NodeId; far: number } | null = null;
    for (const { id } of SKILL_NODES) {
      const [dx, dy] = [placeOf(id).x - from.x, placeOf(id).y - from.y];
      const ahead = dx * way.x + dy * way.y;
      const far = ahead + 2 * (Math.abs(dx * way.y) + Math.abs(dy * way.x));
      if (id !== this.selected && ahead > 3 && far < (best?.far ?? Infinity)) best = { id, far };
    }
    if (!best) return;
    this.pick(best.id);
    this.motion.moveTo(broughtIntoView(this.layout, this.motion.target, best.id));
  }

  /** On the whole brain the arrows go from quarter to quarter, and Enter goes in. */
  private focusLobe(way: Point): void {
    const now = LOBES.find((lobe) => lobe === this.hits.touched.focused);
    const from = now ? LOBE_SIDE[now] : { x: -1, y: 1 };
    const to = { x: way.x || from.x, y: way.y || from.y };
    const lobe = LOBES.find((id) => LOBE_SIDE[id].x === to.x && LOBE_SIDE[id].y === to.y);
    if (lobe) this.hits.focus(lobe);
  }

  // --- Drawing ---

  private draw(pictures: Pictures, layout: BrainLayout, status: BrainStatus): void {
    const { motion, selected, resetting } = this;
    const still = this.stillness.matches;
    const { shown, label, camera, target, strike, thought } = motion;
    // Drawn again only when something it shows has changed. The rings' light needs every frame.
    const drawn = JSON.stringify([
      [layout, status.level, status.brains, status.owned.length, status.reset],
      [shown, label, camera, target, strike?.ms, thought?.t, selected, resetting],
      [Math.min(motion.grown, 99), this.hits.touched],
      [this.swellFrame(still), still || !showsCells(layout, camera) ? 0 : motion.ms],
    ]);
    if (drawn === this.drawn) return;
    this.drawn = drawn;

    const context = this.cleared(layout);
    const fill = fillOn(context);
    if (shown < 1) {
      this.drawOpening(context, pictures, layout, status);
      this.hits.sync([], CORNER, layout);
      return;
    }
    const tags = new Tags(fill, this.hits.touched);
    this.drawFlesh(context, pictures.folds, layout, status);
    const scene: Scene = {
      context,
      fill,
      tags,
      layout,
      motion,
      status,
      selected,
      still,
      touched: this.hits.touched,
      awake: this.awake(status),
      cracksOf: (id) => this.cracksOf(pictures.folds, id),
      onPick: (id) => this.pick(id),
      onLobe: (lobe) => this.goToLobe(lobe),
    };
    if (showsCells(layout, camera)) drawCloseUp(scene, frontRects(layout));
    else drawWholeBrain(scene);
    drawFront(scene, pictures.brain, resetting, this.front);
    this.hits.sync(motion.isOpen ? tags.hits : [], CORNER, layout);
    this.describe(scene);
  }

  private cleared({ screen, scale }: BrainLayout): CanvasRenderingContext2D {
    const { canvas } = this;
    if (canvas.width !== screen.w || canvas.height !== screen.h) {
      Object.assign(canvas, { width: screen.w, height: screen.h });
      Object.assign(canvas.style, {
        width: `${screen.w * scale}px`,
        height: `${screen.h * scale}px`,
      });
    }
    const context = contextOf(canvas);
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, screen.w, screen.h);
    return context;
  }

  /** The eyes closing over the diner, then the brain coming out of the dark. */
  private drawOpening(
    context: CanvasRenderingContext2D,
    { folds }: Pictures,
    layout: BrainLayout,
    status: BrainStatus,
  ): void {
    const { screen } = layout;
    const { shown } = this.motion;
    const fill = fillOn(context);
    if (!eyesShut(shown)) return drawEyelids(fill, screen, shown);
    fill(0, 0, screen.w, screen.h, INK);
    const { zoom, radius } = appearing(shown, screen);
    if (radius > 0) this.drawFlesh(context, folds, layout, status, { zoom, radius });
  }

  /** The brain itself, kept until it changes: it is the slow part. */
  private drawFlesh(
    context: CanvasRenderingContext2D,
    folds: Folds,
    layout: BrainLayout,
    status: BrainStatus,
    coming?: { zoom: number; radius: number },
  ): void {
    const { motion } = this;
    const { strike, thought } = motion;
    const { screen, middle } = layout;
    const camera = coming
      ? { ...motion.camera, zoom: motion.camera.zoom * coming.zoom }
      : motion.camera;
    const { hovered, pressed, focused } = this.hits.touched;
    const lit = LOBES.find((lobe) => [hovered, pressed, focused].includes(lobe));
    const swell = this.swellFrame(this.stillness.matches);
    const bright = thought ? passing(thought) : [];
    const drawn = JSON.stringify([
      [screen, camera, coming, lit, swell, bright],
      [status.owned.length, strike?.id, strike?.ms],
    ]);
    const { art, image } = this.fleshOf(screen);
    if (drawn !== this.drawnFlesh) {
      this.drawnFlesh = drawn;
      paintFlesh(new Uint32Array(image.data.buffer), screen.w, middle, camera, folds, {
        patches: patches(new Set(status.owned), wakingBy(strike), bright),
        dim: strike !== null && strike.big && !hasLanded(strike),
        lit: lit ? LOBE_SIDE[lit] : null,
        ripple: strike ? shudder(strike) : swelling(swell, camera.zoom),
        clearing: coming ? { ...middle, radius: coming.radius } : null,
      });
      contextOf(art).putImageData(image, 0, 0);
    }
    context.drawImage(art, 0, 0);
  }

  /** One picture for the flesh, as large as the screen. */
  private fleshOf({ w, h }: BrainLayout['screen']): { art: Art; image: ImageData } {
    if (this.flesh?.art.width !== w || this.flesh.art.height !== h)
      this.flesh = { art: picture(w, h, () => undefined), image: new ImageData(w, h) };
    return this.flesh;
  }

  /** Which picture of the slow swell it is, or -1 for none. */
  private swellFrame(still: boolean): number {
    const { motion } = this;
    if (still || !motion.ready || motion.strike) return -1;
    const frame = Math.floor(motion.ms / SWELL.frameMs) % SWELL.every;
    return frame < SWELL.lasts ? frame : -1;
  }

  private awake({ owned }: BrainStatus): Set<LinkEnd> {
    const { strike } = this.motion;
    const awake = new Set<LinkEnd>([STEM, ...owned]);
    if (strike && !hasLanded(strike)) awake.delete(strike.id);
    return awake;
  }

  private cracksOf(folds: Folds, id: LinkEnd): readonly Crack[] {
    const cracks = this.cracks.get(id) ?? growCracks(id, (x, y) => isFlesh(folds, x, y));
    this.cracks.set(id, cracks);
    return cracks;
  }

  /** What a screen reader finds: what is left to spend, and what the label says. */
  private describe(scene: Scene): void {
    const { layout, motion, status } = scene;
    const parts = [`${countOf(status.brains, 'brain')} to spend`];
    if (this.resetting || showsCells(layout, motion.target)) {
      const { title, text, note } = labelText(scene, this.resetting);
      parts.push(title, text, note?.text ?? '');
    } else
      parts.push(`Pick a part to look closer: ${LOBES.map((id) => LOBE_NAMES[id]).join(', ')}`);
    const words = parts
      .filter(Boolean)
      .map((part) => (/[.?!]$/.test(part) ? part : `${part}.`))
      .join(' ');
    if (this.words.textContent !== words) this.words.textContent = words;
  }
}

const CORNER = { x: 0, y: 0 };

function swelling(frame: number, zoom: number): Ripple | null {
  if (frame < 0) return null;
  return {
    at: placeOf(STEM),
    radius: (frame / SWELL.lasts) * 230 - 30,
    width: 60,
    push: 1.5 / Math.min(1.4, zoom),
  };
}
