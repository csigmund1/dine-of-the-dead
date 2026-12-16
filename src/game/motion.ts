import { sameTile, tileDistance, type Tile } from '../sim/grid';
import type { Walker } from '../sim/walking';
import type { Handling } from '../sim/workers';
import { tileToWorld, type Point } from './iso';
import { walkerDepth } from './walkerView';

/** A walker moving further than this (tiles) in one tick jumped (e.g. a load): don't glide. */
const MAX_GLIDE = 1;

/** The point `t` (0–1) of the way from `a` to `b`. */
export function lerpTile(a: Tile, b: Tile, t: number): Tile {
  return { col: a.col + (b.col - a.col) * t, row: a.row + (b.row - a.row) * t };
}

/** Where and how a walker is drawn this frame. */
export interface Drawn {
  /** Position in tile units, between the last two ticks. */
  pos: Tile;
  /**
   * Its feet in world px, on the floor. A zombie in its chair has them there too: its seated
   * sprite is drawn sitting on the chair from the floor up.
   */
  foot: Point;
  depth: number;
  /** Walking, or still gliding to where the sim already has it. */
  moving: boolean;
}

/**
 * Smooth movement between sim ticks. The sim moves walkers only once per tick (100 ms), so drawing
 * them where the sim has them makes them jump several pixels a few times a second. Instead each
 * walker is drawn between where it stood before the last tick and where it is now, by how far real
 * time has got toward the next tick. This shows movement up to one tick late, the usual trade.
 * Everything drawn on or over a walker gets its place from `drawn`, never from `walker.pos`.
 */
export class Motion {
  private readonly before = new WeakMap<Walker, Tile>();

  /** `tickProgress` says how far (0–1) real time has got toward the next tick. */
  constructor(private readonly tickProgress: () => number) {}

  /** Call just before a frame's last tick (Session.update's `beforeLastTick`). */
  remember(walkers: Iterable<Walker>): void {
    for (const walker of walkers) this.before.set(walker, { ...walker.pos });
  }

  drawn(walker: Walker): Drawn {
    const pos = this.pos(walker);
    return {
      pos,
      foot: tileToWorld(pos),
      depth: walkerDepth(pos),
      moving: walker.path.length > 0 || !sameTile(pos, walker.pos),
    };
  }

  /**
   * How far (ms) into handling a load a worker is drawn: one tick behind the sim, like walking.
   * `perTick` is what a tick adds (see handlingPerTick).
   */
  handlingMs(handling: Handling, perTick: number): number {
    return handling.elapsedMs - perTick * (1 - this.tickProgress());
  }

  private pos(walker: Walker): Tile {
    const from = this.before.get(walker);
    if (!from || sameTile(from, walker.pos) || tileDistance(from, walker.pos) > MAX_GLIDE) {
      return walker.pos;
    }
    return lerpTile(from, walker.pos, this.tickProgress());
  }
}
