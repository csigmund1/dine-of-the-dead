import { skillNode, type NodeId } from '../../../sim/skillNodes';
import { countOf } from '../../format';
import type { Art } from '../canvasArt';
import { easeOut } from '../easing';
import { COIN, drawText, textWidth, wrapText } from '../shelf/font';
import { GOLD, INK, PAPER, type Fill, type Rect } from '../shelf/pixels';
import { nodeText, resetBlocked, resetQuestion, restingText, type LabelText } from './brainWords';
import { hasLanded } from './brainMotion';
import { canGoCloser, canGoFurther, type BrainLayout } from './camera';
import { drawNode, drawRinged } from './cells';
import { DUST, PLUM, RED } from './colors';
import { shownState, type Scene } from './scene';

/** What lies in front of the brain: the count, Reset, Close, the zoom, and the label at the foot. */

export interface FrontActions {
  onClose: () => void;
  onCloser: () => void;
  onFurther: () => void;
  onBuy: (id: NodeId) => void;
  /** Reset was pressed: asks first, or says why not. */
  onAskReset: () => void;
  onReset: () => void;
  onKeep: () => void;
}

const GRAY = '#595347';
const GREEN = '#5a7f3a';
/** The radius of a node's picture on the label. */
const PICTURE_RADIUS = { small: 6, medium: 9, big: 12 } as const;

/** Where the count and the tags are, so no node under them can be pressed. */
export function frontRects({ screen: { w, h }, tall, low, label }: BrainLayout): Rect[] {
  const corner = low
    ? [
        { x: w - 42, y: 0, w: 42, h: 16 },
        { x: w - 60, y: 24, w: 60, h: 14 },
      ]
    : [{ x: w - 100, y: 0, w: 100, h: 18 }];
  return [
    ...corner,
    tall ? { x: 0, y: 0, w, h: 18 } : { x: 0, y: 0, w: 48, h: 44 },
    { x: w - 52, y: label.y - (tall ? 20 : 26), w: 52, h: 20 },
    { x: label.x, y: label.y - 2, w: label.w, h },
  ];
}

export function drawFront(
  scene: Scene,
  brain: Art,
  resetting: boolean,
  actions: FrontActions,
): void {
  const { context, fill, tags, layout, motion, status } = scene;
  const { screen, tall, low, label } = layout;
  const { w, h } = screen;
  if (tall)
    drawText(fill, countOf(status.brains, 'brain'), 7, 6, GOLD, { bold: true, outline: INK });
  else {
    context.drawImage(brain, 6, 5);
    const count = String(status.brains);
    const left = 27 - Math.round(textWidth(count, true) / 2);
    drawText(fill, count, left, 17, GOLD, { bold: true, outline: INK });
    drawText(fill, 'to spend', 6, 38, PAPER, { outline: INK });
  }

  const { cost } = status.reset;
  const why = resetBlocked(status.reset);
  const text = `Reset ${COIN}${cost}`;
  const [resetW, closeW] = [textWidth(text) + 8, textWidth('Close') + 8];
  tags.text(
    { id: 'close', name: 'Close', text: 'Close', onTop: true, onPress: actions.onClose },
    w - 6 - closeW / 2,
    low ? 2 : 4,
    3,
  );
  tags.text(
    {
      id: 'reset',
      name: why ? `Reset, ${why}` : `Reset for ${cost} coins`,
      text,
      dull: why !== null,
      onTop: true,
      onPress: actions.onAskReset,
    },
    low ? w - 4 - resetW / 2 : w - 15 - closeW - resetW / 2,
    low ? 26 : 4,
    2,
  );

  for (const [id, name, sign, x, can, onPress] of [
    ['in', 'Zoom in', '+', w - 14, canGoCloser(motion.target), actions.onCloser],
    ['out', 'Zoom out', '−', w - 35, canGoFurther(layout, motion.target), actions.onFurther],
  ] as const)
    tags.text(
      { id, name, text: sign, bold: true, disabled: !can, onTop: true, onPress },
      x,
      label.y - (tall ? 17 : 21),
      3,
    );

  const up = easeOut(motion.label);
  if (up > 0.02) drawLabel(scene, resetting, Math.round((1 - up) * (label.h + 8)), actions);
  else if (!low && motion.camera.zoom < layout.whole * 1.03) {
    const hint = 'Pick a part to look closer';
    const left = Math.round(w / 2 - textWidth(hint) / 2);
    drawText(fill, hint, left, h - (tall ? 26 : 13), DUST, { outline: INK });
  }
}

/** What the label says now. */
export function labelText(
  { status, selected, motion }: Pick<Scene, 'status' | 'selected' | 'motion'>,
  resetting: boolean,
): LabelText {
  const why = resetBlocked(status.reset);
  if (resetting)
    return why ? { title: why, text: '' } : { title: resetQuestion(status.owned), text: '' };
  if (!selected) return restingText(status);
  const { strike } = motion;
  const onItsWay = strike?.id === selected && !hasLanded(strike);
  return nodeText(skillNode(selected), status.stateOf(selected), status.brains, onItsWay);
}

/** A paper label, always in the same place and as big, whatever is on it. `below` as it slides in. */
function drawLabel(scene: Scene, resetting: boolean, below: number, actions: FrontActions): void {
  const { fill, tags, layout, status, selected } = scene;
  const { tall } = layout;
  const { x, w, h } = layout.label;
  const y = layout.label.y + below;
  drawPaper(fill, { x, y, w, h });
  const write = (text: string, left: number, top: number, color: string, bold = false) =>
    drawText(fill, text, left, top, color, { bold });
  const { title, text, note, price } = labelText(scene, resetting);

  if (resetting && !resetBlocked(status.reset)) {
    wrapText(title, tall ? w - 12 : w - 150).forEach((line, i) =>
      write(line, x + 7, y + 5 + i * 10, PLUM),
    );
    const top = tall ? y + h - 17 : y + (h >> 1) - 6;
    const { cost } = status.reset;
    tags.text(
      {
        id: 'yes',
        name: `Yes, reset for ${cost} coins`,
        text: `Yes, ${COIN}${cost}`,
        bold: true,
        onTop: true,
        onPress: actions.onReset,
      },
      tall ? x + 44 : x + w - 98,
      top,
      2,
    );
    tags.text(
      { id: 'keep', name: 'Keep everything', text: 'Keep', onTop: true, onPress: actions.onKeep },
      tall ? x + w - 34 : x + w - 26,
      top,
      3,
    );
    return;
  }

  const picked = resetting ? null : selected;
  if (picked) drawPicture(scene, picked, x + (tall ? 17 : 18), y + (tall ? 20 : h >> 1));
  const left = x + (picked ? (tall ? 34 : 37) : 8);
  write(title, left, y + 4, PLUM, true);
  wrapText(text, textRoom(layout, picked !== null)).forEach((line, i) =>
    write(line, left, y + 14 + i * 9, GRAY),
  );
  if (price && picked) {
    const onPress = () => actions.onBuy(picked);
    tags.text(
      {
        id: 'buy',
        name: `Buy for ${price}`,
        text: `Spend ${price}`,
        bold: true,
        onTop: true,
        onPress,
      },
      tall ? x + w / 2 : x + w - 47,
      tall ? y + h - 15 : y + (h >> 1) - 6,
      6,
    );
  } else if (note) {
    const color = note.good ? GREEN : RED;
    wrapText(note.text, tall ? w - 14 : 74).forEach((line, i) =>
      write(line, tall ? x + 8 : x + w - 78, y + (tall ? h - 12 : 3) + i * 9, color, note.good),
    );
  }
}

/** How wide the words on the label may be, beside a node's picture and what it costs. */
export const textRoom = ({ tall, label }: BrainLayout, picked: boolean): number =>
  label.w - (picked ? (tall ? 34 : 37) : 8) - (tall ? 4 : picked ? 100 : 12);

function drawPaper(fill: Fill, { x, y, w, h }: Rect): void {
  fill(x - 1, y - 1, w + 2, h + 2, INK);
  fill(x, y, w, h, PAPER);
  fill(x, y + h - 1, w, 1, DUST);
  fill(x + w - 1, y, 1, h, DUST);
  for (const i of [x, x + w - 1]) for (const j of [y, y + h - 1]) fill(i, j, 1, 1, INK);
  // Worn corners.
  fill(x + 1, y + h - 4, 3, 2, DUST);
  fill(x + w - 12, y + 1, 7, 1, DUST);
  fill(x + w - 8, y + 2, 5, 1, DUST);
}

/** The picked node as it is on the brain, without its cracks. */
function drawPicture(scene: Scene, id: NodeId, x: number, y: number): void {
  const { context, fill } = scene;
  const node = skillNode(id);
  const state = shownState(scene, id);
  const look = { state, radius: PICTURE_RADIUS[node.size], ring: null, struck: false, glint: null };
  if (state !== 'owned') return drawRinged(fill, node, x, y, look);
  const bare = { zoom: 1, cracks: [], reach: 0, knot: false, pressed: false };
  drawNode(context, fill, node, { x, y }, { ...look, ...bare });
}
