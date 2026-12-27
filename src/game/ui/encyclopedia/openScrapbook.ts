import { drawPageShadow, drawTurningPage } from '../bookcase/turningPage';
import { LANDED } from '../bookcase/pageBend';
import type { Side } from '../bookcase/leaves';
import { fillOn, picture, silhouette, type Art } from '../canvasArt';
import { easeOut } from '../easing';
import { INK, PAPER, type Fill } from '../shelf/pixels';
import { drawFocus } from '../shelf/wood';
import { centred, drawBoards, frontCover, TEXT, type Kit } from './bookArt';
import { pageRect, TABS } from './layout';
import { drawPage, type PageTouch, type Printed } from './printedPages';
import { turnedAt, type Flight } from './scrapbookMotion';
import { tabOf, type Spread, type Tab } from './spreads';

/** The scrapbook lying open, its pages in the air, and its cover swinging over. */

const TAB_COLORS: Record<Tab, { light: string; dark: string; text: string }> = {
  zombies: { light: '#d8504a', dark: '#9e2834', text: '#f3f6ef' },
  stats: { light: '#f5a947', dark: '#945124', text: TEXT.ink },
  settings: { light: '#4f7f7a', dark: '#235a62', text: '#f3f6ef' },
};
const PAGE_SHADE = '#2a1f33';

/** What can be pressed on the open book. */
export interface BookTouch extends PageTouch {
  onTab: (tab: Tab) => void;
}

/**
 * The cover, tabs and pages. `here` is the opening it is at, or on its way to; `keepPage` keeps the
 * pictures of the pages in the air until something printed on them changes.
 */
export function drawOpenBook(
  context: CanvasRenderingContext2D,
  kit: Kit,
  printed: Printed,
  here: Spread,
  flight: Flight | null,
  keepPage: Kit['keep'],
  touch: BookTouch | null,
): void {
  const fill = fillOn(context);
  const { single } = kit.layout;
  const chosen = tabOf(here);
  if (touch) pressTabs(kit, chosen, touch);
  // The tabs not chosen stick out from behind the cover; the chosen one is part of the page.
  for (const { id } of TABS) if (id !== chosen) drawTab(fill, kit, id, false, touch);
  drawBoards(context, fill, kit);
  drawTab(fill, kit, chosen, true, touch);
  if (flight) return drawFlight(context, kit, printed, flight, keepPage);
  for (const side of single ? (['right'] as const) : (['left', 'right'] as const))
    drawPage(context, kit, printed, here, side, pageRect(kit.layout, side), touch);
}

const tabId = (id: Tab): string => `tab-${id}`;

/** The tabs from left to right, which is how the keyboard goes through them. */
function pressTabs({ layout }: Kit, chosen: Tab, { tags, onTab }: BookTouch): void {
  TABS.forEach(({ id, name }, at) => {
    const tab = layout.tabs[at];
    if (!tab) return;
    tags.press(
      {
        id: tabId(id),
        name: `${name}${id === chosen ? ', open' : ''}`,
        onPress: () => onTab(id),
      },
      { x: tab.x - 1, y: tab.y - 4, w: tab.w + 2, h: 22 },
    );
  });
}

function drawTab(
  fill: Fill,
  { layout }: Kit,
  id: Tab,
  isChosen: boolean,
  touch: BookTouch | null,
): void {
  const at = TABS.findIndex((tab) => tab.id === id);
  const [tab, rect] = [TABS[at], layout.tabs[at]];
  if (!tab || !rect) return;
  const { x, w } = rect;
  const { light, dark, text } = TAB_COLORS[id];
  const y = rect.y - (isChosen ? 2 : 0);
  const h = isChosen ? layout.top - y : 16;
  fill(x - 1, y + 1, w + 2, h, INK);
  fill(x + 1, y, w - 2, h, INK);
  fill(x, y + 2, w, h - 1, isChosen ? PAPER : light);
  fill(x + 1, y + 1, w - 2, 1, light);
  if (isChosen) fill(x, y + 2, w, 2, light);
  else fill(x, y + h - 2, w, 2, dark);
  centred(fill, tab.name, x + w / 2, rect.y + 5, isChosen ? TEXT.ink : text, true);
  if (touch?.touched.focused === tabId(id)) drawFocus(fill, rect);
}

/** Pages turning one after another, over those that lie still. */
function drawFlight(
  context: CanvasRenderingContext2D,
  kit: Kit,
  printed: Printed,
  flight: Flight,
  keepPage: Kit['keep'],
): void {
  const { layout, keep } = kit;
  const { w, h } = layout.page;
  const { path, way } = flight;
  const print = (spread: Spread | undefined, side: Side): Art => {
    const shown = spread ?? { kind: 'blank' };
    return keepPage(`${JSON.stringify(shown)} ${side}`, () =>
      picture(w, h, (page) => drawPage(page, kit, printed, shown, side, { x: 0, y: 0, w, h })),
    );
  };
  const [from, to]: [Side, Side] = way > 0 ? ['right', 'left'] : ['left', 'right'];
  const pages = path.slice(1).map((_, k) => ({ k, t: turnedAt(flight, k) }));
  const lifted = pages.filter(({ t }) => t > 0).length;
  const landed = pages.filter(({ t }) => t >= LANDED).length;
  context.drawImage(print(path[lifted], from), pageRect(layout, from).x, layout.top);
  context.drawImage(print(path[landed], to), pageRect(layout, to).x, layout.top);

  const flying = pages.slice(landed, lifted);
  const outline = keep('leaf', () => picture(w, h, (_, fill) => fill(0, 0, w, h, INK)));
  const leaf = { outline, shade: keep('leaf shade', () => silhouette(outline, PAGE_SHADE)) };
  // Those past the middle lie over each other the other way round.
  const over = flying.filter(({ t }) => t >= LANDED * 0.55);
  const rising = flying.filter(({ t }) => t < LANDED * 0.55).reverse();
  const book = pageRect(layout, 'right');
  for (const highest of [rising.at(-1), over[0]])
    if (highest) drawPageShadow(context, highest.t, way, book);
  for (const { k, t } of [...rising, ...over]) {
    const [front, back] = [print(path[k], from), print(path[k + 1], to)];
    drawTurningPage(context, { front, back, leaves: { front: leaf, back: leaf } }, t, way, book);
  }
}

/**
 * The book part open: its cover swings over from the right and takes the left half of the picture
 * `flat`, the book lying open, with it. An open book is wider, so it moves over as it opens.
 */
export function drawSwingingOpen(
  context: CanvasRenderingContext2D,
  kit: Kit,
  flat: Art,
  opened: number,
): void {
  const { screen, spine, top, rim, page, single } = kit.layout;
  const [w, h] = [page.w + rim, page.h + 2 * rim];
  const swung = easeOut(opened);
  const at = spine + (single ? 0 : Math.round((-w / 2) * (1 - swung)));
  const right = screen.w - spine;
  context.drawImage(flat, spine, 0, right, screen.h, at, 0, right, screen.h);
  const facing = Math.cos(Math.PI * swung);
  const height = Math.sin(Math.PI * swung);
  const isFront = facing > 0;
  const reach = Math.round(w * Math.abs(facing));
  const art = isFront ? frontCover(kit, w, h) : flat;
  if (isFront) {
    context.globalAlpha = 0.24 * Math.min(1, opened * 6);
    fillOn(context)(at, top, Math.min(page.w, reach + 10), page.h, INK);
    context.globalAlpha = 1;
  }
  const middle = top - rim + h / 2;
  const [tall, above] = isFront ? [h, h / 2] : [screen.h, middle];
  for (let i = 0; i < reach; i++) {
    const column = Math.min(w - 1, Math.floor(((i + 0.5) / reach) * w));
    const scale = 1 + 0.14 * (column / w) * height; // nearer to the player
    const y = Math.round(middle - above * scale);
    const [source, x] = isFront ? [column, at + i] : [spine - 1 - column, at - 1 - i];
    context.drawImage(art, source, 0, 1, tall, x, y, 1, Math.round(tall * scale));
  }
}
