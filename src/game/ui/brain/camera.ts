import { LOBES, type LinkEnd, type Lobe } from '../../../sim/skillNodes';
import type { Point } from '../../iso';
import { caseLayout } from '../bookcase/layout';
import { clamp } from '../easing';
import type { PictureSize } from '../hitLayer';
import type { Rect } from '../shelf/pixels';
import { BRAIN_HALF, lobeBox, placeOf } from './places';

/** Where everything is on the screen, and which part of the brain shows, for any window. Pure. */

/** What is in the middle of the picture, in the brain's units, and how many pixels one takes. */
export interface Camera extends Point {
  zoom: number;
}

export interface BrainLayout extends PictureSize {
  /** An upright phone. */
  tall: boolean;
  /** Too low for more than the brain itself. */
  low: boolean;
  /** Where the brain may be when the label is up, and its middle. */
  room: Rect;
  middle: Point;
  /** The label at the foot. */
  label: Rect;
  /** Where the stem is when the whole brain shows. */
  wholeY: number;
  /** The zooms at which the whole brain and one lobe show. */
  whole: number;
  part: number;
  /** From this zoom on the cells are drawn, and are big enough to press; before it they are lights. */
  cells: number;
}

/** The closest you can come. */
const CLOSEST = 3;
/** A window with fewer rows than this has no room for hints. */
const LOW = 210;
/** How far past the brain's edge the picture can be pushed. */
const PAST_EDGE = 12;
/** What the small brain adds under the back. */
const BELOW = 16;

export function brainLayout(windowW: number, windowH: number): BrainLayout {
  const { scale, screen, wide } = caseLayout(windowW, windowH);
  const { w, h } = screen;
  const tall = !wide;
  const low = wide && h < LOW;
  const labelW = tall ? w - 10 : Math.min(346, w - 90);
  const labelH = tall ? 58 : 32;
  const label = {
    x: Math.round((w - labelW) / 2),
    y: h - labelH - (tall ? 5 : 4),
    w: labelW,
    h: labelH,
  };
  const top = tall ? 20 : low ? 2 : 6;
  const room = { x: 4, y: top, w: w - 8, h: label.y - top - 4 };
  // The whole brain has the whole screen; one lobe leaves room for the label.
  const wholeH = h - (tall ? 60 : low ? 10 : 34);
  const whole = Math.min((w - 12) / (2 * BRAIN_HALF.w), wholeH / (2 * BRAIN_HALF.h + BELOW));
  const lobe = Math.min(...LOBES.map(lobeBox).flatMap((box) => [room.w / box.w, room.h / box.h]));
  const cells = Math.max(2 / scale, (whole + lobe) / 2);
  return {
    scale,
    screen,
    tall,
    low,
    room,
    label,
    whole,
    cells,
    part: Math.max(lobe, cells),
    middle: { x: Math.round(w / 2), y: Math.round(room.y + room.h / 2) },
    wholeY: Math.round(tall ? 20 + wholeH / 2 : (low ? 5 : 9) + BRAIN_HALF.h * whole),
  };
}

/** Keeps the picture from being pushed away: its edge stops in the middle of the room. */
export function held(layout: BrainLayout, camera: Camera): Camera {
  const { whole, part, middle, wholeY, room } = layout;
  const zoom = clamp(camera.zoom, whole, CLOSEST);
  const closeness = clamp((zoom - whole) / (part - whole));
  // All of it in sight has its own middle, and nothing to push about.
  const free = Math.min(1, closeness * 3);
  const rest = ((middle.y - wholeY) / zoom) * (1 - closeness);
  const slack = (half: number, size: number) =>
    Math.max(0, half + PAST_EDGE - size / 2 / zoom) * free;
  const [x, y] = [slack(BRAIN_HALF.w, room.w), slack(BRAIN_HALF.h, room.h)];
  return { x: clamp(camera.x, -x, x), y: clamp(camera.y, rest - y, rest + y), zoom };
}

export const wholeView = (layout: BrainLayout): Camera =>
  held(layout, { x: 0, y: 0, zoom: layout.whole });
export const lobeView = (layout: BrainLayout, lobe: Lobe): Camera =>
  held(layout, { ...lobeBox(lobe).middle, zoom: layout.part });

/** Whether the cells show, and not only lights. */
export const showsCells = ({ cells }: BrainLayout, { zoom }: Camera): boolean =>
  zoom >= cells * 0.995;

/** Zooms so that what is under a point of the picture stays there. */
export function zoomed(
  layout: BrainLayout,
  from: Camera,
  zoom: number,
  under: Point = layout.middle,
  now: Point = under,
): Camera {
  const { middle, whole } = layout;
  const to = clamp(zoom, whole, CLOSEST);
  return held(layout, {
    x: from.x + (under.x - middle.x) / from.zoom - (now.x - middle.x) / to,
    y: from.y + (under.y - middle.y) / from.zoom - (now.y - middle.y) / to,
    zoom: to,
  });
}

/** One press of + from here. The first one brings the cells into sight. */
export const closer = (layout: BrainLayout, from: Camera): Camera =>
  zoomed(
    layout,
    from,
    showsCells(layout, from) ? from.zoom * 1.4 : Math.max(from.zoom * 1.5, layout.cells * 1.02),
  );
/** One press of −; the last one shows the whole brain. */
export const further = (layout: BrainLayout, from: Camera): Camera =>
  from.zoom / 1.4 < layout.cells ? wholeView(layout) : zoomed(layout, from, from.zoom / 1.4);
export const canGoCloser = ({ zoom }: Camera): boolean => zoom < CLOSEST - 0.01;
export const canGoFurther = ({ whole }: BrainLayout, { zoom }: Camera): boolean =>
  zoom > whole + 0.01;

/** Moves just enough to have a node in the open. */
export function broughtIntoView(layout: BrainLayout, from: Camera, id: LinkEnd): Camera {
  const { middle, screen, room, label } = layout;
  const { x, y } = placeOf(id);
  const [near, foot] = [24, 14];
  const unit = (pixels: number) => pixels / from.zoom;
  return held(layout, {
    x: clamp(from.x, x - unit(screen.w - near - middle.x), x - unit(near - middle.x)),
    y: clamp(from.y, y - unit(label.y - foot - middle.y), y - unit(room.y + near - middle.y)),
    zoom: from.zoom,
  });
}

/** Where a place on the brain is in the picture. */
export const onScreen = (
  { middle }: Pick<BrainLayout, 'middle'>,
  { x, y, zoom }: Camera,
  place: Point,
): Point => ({
  x: Math.round(middle.x + (place.x - x) * zoom),
  y: Math.round(middle.y + (place.y - y) * zoom),
});
