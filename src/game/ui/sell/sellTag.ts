import './sell.css';
import { fillOn, wiped } from '../canvasArt';
import { el } from '../dom';
import { HitLayer } from '../hitLayer';
import { BUTTON_RECTS, RIGHT } from '../shelf/paintShelf';
import { drawText, textWidth } from '../shelf/font';
import { GOLD, INK, type Fill } from '../shelf/pixels';
import { HUD_PIXEL } from '../shelf/wood';
import { Tags } from '../tags';
import { askText, PICK_FIRST, sellName, sellText, TAG_SIZE, type ForSale } from './sellWords';

export interface SellActions {
  onSell: (id: number) => void;
  /** The tag was pressed, but the item can't be sold now. */
  onCantSell: (why: string) => void;
}

const SIZE = { scale: HUD_PIXEL, screen: TAG_SIZE };
const CORNER = { x: 0, y: 0 };
const MIDDLE = TAG_SIZE.w / 2;
/** On an upright phone its middle stays this far (HUD pixels) from the left, clear of the Guests tag. */
const GUESTS_TAG_CLEAR = BUTTON_RECTS.guests.x + BUTTON_RECTS.guests.w + 15;

/**
 * The paper tag over the Edit sign, in Edit mode: Sell and what the selected item gives, which asks
 * first ("Yes" calls `onSell`, "No" goes back). It keeps one place, so it never covers the furniture.
 */
export class SellTag {
  readonly root = el('div', {
    className: 'sell-tag on-picture',
    role: 'group',
    'aria-label': 'Sell',
    tabindex: '-1',
  });
  private readonly canvas = el('canvas', { 'aria-hidden': 'true' });
  private readonly hits = new HitLayer(this.root);
  /** The item it is asking about. */
  private asking: number | null = null;
  /** What it was last drawn from, to draw it again only when that has changed. */
  private drawn = '';

  constructor(private readonly actions: SellActions) {
    this.root.append(this.canvas);
    this.root.hidden = true;
    const { edit } = BUTTON_RECTS;
    const right = RIGHT.w - edit.x - (edit.w + TAG_SIZE.w) / 2;
    const farthest = `calc(100% - ${(GUESTS_TAG_CLEAR + TAG_SIZE.w / 2) * HUD_PIXEL}px)`;
    this.root.style.right = `min(${right * HUD_PIXEL}px, ${farthest})`;
    this.root.style.bottom = `${(RIGHT.h - edit.y) * HUD_PIXEL}px`;
  }

  /** `item` is what is selected, or null; the tag is there for as long as the player is `editing`. */
  update(editing: boolean, item: ForSale | null): void {
    if (!editing || !item || item.obstacle || item.id !== this.asking) this.asking = null;
    if (this.root.hidden === editing) this.root.hidden = !editing;
    if (!editing) return;
    const { touched } = this.hits;
    const drawn = JSON.stringify([item, this.asking, touched]);
    if (drawn === this.drawn) return;
    this.drawn = drawn;
    const fill = fillOn(wiped(this.canvas, SIZE));
    const tags = new Tags(fill, touched);
    if (item && this.asking !== null) this.drawQuestion(fill, tags, item);
    else this.drawSell(tags, item);
    this.hits.sync(tags.hits, CORNER, SIZE);
  }

  private drawSell(tags: Tags, item: ForSale | null): void {
    const obstacle = item ? item.obstacle : PICK_FIRST;
    const spec = {
      id: 'sell',
      name: item ? sellName(item) : `Sell. ${PICK_FIRST}`,
      text: item ? sellText(item) : 'Sell',
      bold: true,
      dull: obstacle !== null,
      onPress: () => {
        if (obstacle !== null) this.actions.onCantSell(obstacle);
        else if (item) this.asking = item.id;
      },
    };
    tags.text(spec, MIDDLE, 21);
  }

  private drawQuestion(fill: Fill, tags: Tags, item: ForSale): void {
    const { id, name, price } = item;
    const text = askText(item);
    const look = { bold: true, outline: INK };
    drawText(fill, text, Math.round(MIDDLE - textWidth(text, true) / 2), 5, GOLD, look);
    const yes = {
      id: 'yes',
      name: `Yes, sell ${name} for ${price} coins`,
      text: 'Yes',
      bold: true,
      onPress: () => {
        this.asking = null;
        this.actions.onSell(id);
      },
    };
    tags.text(yes, MIDDLE - 19, 21);
    const no = { id: 'no', name: 'No, keep it', text: 'No', onPress: () => (this.asking = null) };
    tags.text(no, MIDDLE + 19, 21);
  }
}
