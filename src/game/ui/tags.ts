import type { Fill, Rect } from './shelf/pixels';
import { INK, PAPER } from './shelf/pixels';
import { textWidth } from './shelf/font';
import { drawFocus, drawTag } from './shelf/wood';

/** What the player is doing to the thing with this id. */
export interface Touched {
  hovered: string | null;
  pressed: string | null;
  focused: string | null;
}

/** Something on a picture that can be pressed; becomes a real button (hitLayer.ts). */
export interface Hit extends Rect {
  id: string;
  /** What a screen reader calls it. */
  name: string;
  onPress: () => void;
  /** It shows why it can't be used, and does nothing. */
  disabled?: boolean;
  /** The same as another button, for a pointer only. */
  extra?: boolean;
  /** The dish it belongs to. */
  row?: string;
  /** It lies over the others where they overlap. */
  onTop?: boolean;
}

export interface TagSpec extends Pick<
  Hit,
  'id' | 'name' | 'onPress' | 'disabled' | 'row' | 'onTop'
> {
  text: string;
  bold?: boolean;
  /** It looks as if it can't be used, and says why when it is pressed. */
  dull?: boolean;
}

const HEIGHT = 13;

/** Draws paper tags, and collects what can be pressed. Without `touched` they are only drawn. */
export class Tags {
  readonly hits: Hit[] = [];

  constructor(
    private readonly fill: Fill,
    private readonly touched: Touched | null,
  ) {}

  /** A tag with its middle at `x`; it can be pressed `pad` pixels to either side of it too. */
  text(spec: TagSpec, x: number, y: number, pad = 5): void {
    const { text, bold = false, id } = spec;
    const disabled = spec.disabled ?? spec.dull ?? false;
    const lift = this.lift(id, disabled);
    const pressed = this.touched?.pressed === id;
    drawTag(this.fill, text, x, y + lift, { bold, pressed, disabled });
    const w = textWidth(text, bold) + 10;
    const box = { x: Math.round(x - (w - 2) / 2) - 1, y, w, h: HEIGHT };
    this.press(spec, { x: box.x - pad, y: y - 5, w: w + 2 * pad, h: HEIGHT + 11 });
    this.ring(id, { ...box, x: box.x + 1, y: y + lift, w: w - 2 });
  }

  /** A tag with an arrow on it, `w` wide. */
  arrow(spec: Omit<TagSpec, 'text'>, to: 'left' | 'right', x: number, y: number, w: number): void {
    const { id, disabled = false } = spec;
    const [h, size] = [26, 6];
    const fill = this.fill;
    const top = y + this.lift(id, disabled);
    const left = Math.round(x - w / 2);
    const pressed = this.touched?.pressed === id;
    fill(left, top, w, h, INK);
    fill(left - 1, top + 1, w + 2, h - 2, INK);
    fill(left, top + 1, w, h - 2, disabled ? '#888373' : pressed ? '#d3c1ad' : PAPER);
    fill(left, top + h - 2, w, 1, disabled ? '#667077' : '#d3c1ad');
    fill(left, top + 1, 1, 2, '#a7a5a3');
    fill(left + w - 2, top + h - 2, 2, 1, INK);
    for (let k = 0; k < size; k++) {
      const half = to === 'left' ? k : size - 1 - k;
      const middle = top + (h >> 1) - 1;
      const at = Math.round(x - size / 2) + k;
      fill(at, middle - half, 1, 2 * half + 1, disabled ? '#3a3632' : '#2a1f33');
    }
    this.press(spec, { x: left - 6, y: y - 5, w: w + 12, h: h + 11 });
    this.ring(id, { x: left, y: top, w, h });
  }

  /** Something that can be pressed and is drawn elsewhere. */
  press(spec: Omit<Hit, keyof Rect>, rect: Rect): void {
    if (this.touched) this.hits.push({ ...spec, ...rect });
  }

  private lift(id: string, disabled: boolean): number {
    if (this.touched?.pressed === id) return 1;
    return this.touched?.hovered === id && !disabled ? -1 : 0;
  }

  private ring(id: string, rect: Rect): void {
    if (this.touched?.focused === id) drawFocus(this.fill, rect);
  }
}

/** What a part of a picture that can be pressed is given to draw itself with. */
export interface Touching {
  tags: Tags;
  touched: Touched;
}
