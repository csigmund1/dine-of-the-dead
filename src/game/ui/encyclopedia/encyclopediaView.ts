import { reducedMotion, setReducedMotion } from '../../preferences';
import { dishImageUrl, ENCYCLOPEDIA_IMAGES, encyclopediaImageUrl } from '../../artUrls';
import { isMet, type Guest } from '../../guestBook';
import { ZOMBIE_SPRITES, type ZombieSprite } from '../../pose';
import { ZOMBIE_ENTRIES } from '../../zombieEntries';
import { isSecretDish } from '../../../sim/dishes';
import { fillOn, loadPictures, picture, wiped, type Art } from '../canvasArt';
import { contextOf, el } from '../dom';
import { clamp, easeOut } from '../easing';
import { HitLayer } from '../hitLayer';
import { INK } from '../shelf/pixels';
import { loadFrames } from '../spritePictures';
import { Tags } from '../tags';
import type { Keep, Kit, ScrapbookPictures } from './bookArt';
import { photosPerSpread, scrapbookLayout, type ScrapbookLayout } from './layout';
import { drawOpenBook, drawSwingingOpen, type BookTouch } from './openScrapbook';
import { cameInWords, favoriteWords, type Printed } from './printedPages';
import { ScrapbookMotion } from './scrapbookMotion';
import { KEEP, RESET, settingsWords } from './settingsPage';
import { statWords, type StatPage } from './statLines';
import { metWords, photosWords, Spreads, tabOf, type Spread, type Tab, type Way } from './spreads';

export interface EncyclopediaActions {
  /** The player has looked at a zombie's own pages. */
  onGuestSeen: (id: ZombieSprite) => void;
  /** The player threw the diner away, to start with a new one. */
  onResetGame: () => void;
}

/** What the book shows, looked up while it is open. */
export interface ScrapbookContent {
  guests: readonly Guest[];
  /** Only looked up while a Stats page is seen: they change with everything that happens. */
  stats: () => readonly StatPage[];
}

const CORNER = { x: 0, y: 0 };
/** The frame of the walk each zombie is pictured in: its first, or where that shows it badly. */
const STILLS: Partial<Record<ZombieSprite, number>> = { 'zombie-dj': 4, 'zombie-clown': 1 };

/**
 * The zombie encyclopedia: a scrapbook of everyone who has been in, opened with the level jar. It
 * rises shut and swings open. Everything is drawn on one canvas that fills the window, with real
 * buttons over what can be pressed (hitLayer.ts). It shows the guests and stats it is given.
 */
export class EncyclopediaView {
  private readonly canvas = el('canvas', {
    className: 'encyclopedia-canvas window-canvas',
    'aria-hidden': 'true',
  });
  private readonly dialog = el('div', {
    className: 'encyclopedia window-picture on-picture',
    role: 'dialog',
    'aria-label': 'Guests',
    tabindex: '-1',
  });
  private readonly words = el('p', { className: 'visually-hidden', 'aria-live': 'polite' });
  private readonly hits: HitLayer;
  private readonly motion = new ScrapbookMotion();
  private pictures: ScrapbookPictures | null = null;
  private layout: ScrapbookLayout | null = null;
  /** The window's size the layout and the kept pictures are for. */
  private window = '';
  private spreads = new Spreads(ZOMBIE_ENTRIES.length, 1);
  private readonly kept = new Map<string, Art>();
  /** Pictures of whole pages, and what was printed on them. */
  private readonly pages = new Map<string, Art>();
  private printed = '';
  /** What it was last drawn from, to draw it again only when that has changed. */
  private drawn = '';
  /** The kind of page last put into words. */
  private described: Spread['kind'] = 'photos';
  /** Settings asks whether to throw the diner away. */
  private asking = false;
  /** The button the keyboard goes to once it is there. */
  private focusNext: string | null = null;
  private lastMs = 0;
  private returnFocus: HTMLElement | null = null;

  constructor(
    private readonly parent: HTMLElement,
    private readonly actions: EncyclopediaActions,
  ) {
    this.dialog.append(this.words);
    this.hits = new HitLayer(this.dialog);
    window.addEventListener('keydown', this.onKey);
    void loadScrapbook().then((pictures) => (this.pictures = pictures));
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.canvas.remove();
    this.dialog.remove();
  }

  show(): void {
    if (this.motion.isOpen) return;
    this.motion.show();
    this.returnFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.parent.append(this.canvas, this.dialog);
    this.dialog.focus({ preventScroll: true });
  }

  /** Gives the game back at once, while the book is still shutting. */
  close(): void {
    if (!this.motion.isOpen) return;
    this.motion.close();
    if (this.dialog.contains(document.activeElement)) this.returnFocus?.focus();
    this.dialog.remove();
  }

  /** Moves and draws it; called every frame. `read` looks up what it shows. */
  update(read: () => ScrapbookContent, nowMs: number): void {
    const ms = clamp(nowMs - this.lastMs, 0, 50);
    this.lastMs = nowMs;
    const { motion, pictures } = this;
    if (!pictures || !motion.isUp) return;
    motion.step(ms, reducedMotion());
    if (!motion.isUp) {
      this.canvas.remove();
      this.drawn = '';
      return;
    }
    if (motion.here.kind !== 'settings') this.asking = false;
    const layout = this.fitted();
    const content = read();
    this.draw({ pictures, layout, keep: this.keep }, content);
    const { here } = motion;
    const shown = here.kind === 'guest' ? content.guests[here.i] : undefined;
    if (shown?.isNew && motion.ready && !motion.flight) this.actions.onGuestSeen(shown.id);
  }

  private fitted(): ScrapbookLayout {
    const { innerWidth, innerHeight } = window;
    const size = `${innerWidth} ${innerHeight}`;
    if (this.layout && size === this.window) return this.layout;
    this.window = size;
    this.kept.clear();
    this.pages.clear();
    const layout = scrapbookLayout(innerWidth, innerHeight);
    this.layout = layout;
    this.spreads = new Spreads(ZOMBIE_ENTRIES.length, photosPerSpread(layout));
    this.motion.moveTo(this.spreads.nearest(this.motion.here));
    return layout;
  }

  // --- What the player does ---

  private turnTo(to: Spread | null, flip: boolean): void {
    if (to) this.motion.turnTo(to, this.spreads, flip, reducedMotion());
  }

  private readonly turnPage = (by: Way): void =>
    this.turnTo(this.spreads.beside(this.motion.here, by), false);

  /** From a zombie's pages to the photos it is among. */
  private readonly backToPhotos = (): void => {
    const { here } = this.motion;
    if (here.kind === 'guest') this.turnTo(this.spreads.photosWith(here.i), true);
  };

  private readonly openTab = (tab: Tab): void => {
    const { here } = this.motion;
    if (tab !== 'zombies') this.turnTo({ kind: tab }, true);
    else if (here.kind === 'guest') this.backToPhotos();
    else if (tabOf(here) !== tab) this.turnTo({ kind: 'photos', n: 0 }, true);
  };

  /** Asks before a reset, or no longer; the keyboard follows to the button that is there now. */
  private readonly ask = (asking: boolean): void => {
    this.asking = asking;
    this.focusNext = asking ? KEEP : RESET;
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    const { motion } = this;
    if (!motion.isOpen || event.defaultPrevented) return;
    if (event.key === 'ArrowLeft') this.turnPage(-1);
    else if (event.key === 'ArrowRight') this.turnPage(1);
    else if (event.key !== 'Escape') return;
    else if (motion.ready && motion.here.kind === 'guest') this.backToPhotos();
    else if (this.asking) this.ask(false);
    else this.close();
    event.preventDefault();
  };

  // --- Drawing ---

  private draw(kit: Kit, content: ScrapbookContent): void {
    const { motion, hits, spreads } = this;
    const { risen, opened, here, flight, ready } = motion;
    const { guests } = content;
    const hasStats = [here, ...(flight?.path ?? [])].some(({ kind }) => kind === 'stats');
    const stats = hasStats ? content.stats() : [];
    const settings = { reducedMotion: reducedMotion(), asking: this.asking };
    const printed = JSON.stringify([guests, stats, settings]);
    const drawn = JSON.stringify([
      [this.window, printed, hits.touched],
      [risen, opened, here, flight, ready],
    ]);
    if (drawn === this.drawn) return;
    this.drawn = drawn;
    if (printed !== this.printed) this.pages.clear();
    this.printed = printed;

    const { layout } = kit;
    const { screen } = layout;
    const context = wiped(this.canvas, layout);
    const fill = fillOn(context);
    const up = easeOut(risen);
    context.globalAlpha = 0.62 * up;
    fill(0, 0, screen.w, screen.h, INK);
    context.globalAlpha = 1;
    const book: Printed = { guests, stats, settings, spreads };
    if (ready) {
      const tags = new Tags(fill, hits.touched);
      const touch: BookTouch = {
        tags,
        touched: hits.touched,
        onPhoto: (i) => this.turnTo({ kind: 'guest', i }, true),
        onBack: this.backToPhotos,
        onTab: this.openTab,
        onMotion: setReducedMotion,
        onAsk: this.ask,
        onReset: this.actions.onResetGame,
      };
      drawOpenBook(context, kit, book, here, flight, this.keepPage, touch);
      this.drawEdgeTags(layout, tags);
      hits.sync(tags.hits, CORNER, layout);
      if (this.focusNext) hits.focus(this.focusNext);
      this.focusNext = null;
    } else {
      const flat = picture(screen.w, screen.h, () => {});
      drawOpenBook(contextOf(flat), kit, book, here, null, this.keepPage, null);
      context.translate(0, Math.round((1 - up) * screen.h));
      drawSwingingOpen(context, kit, flat, opened);
      hits.sync([], CORNER, layout);
    }
    this.describe(book);
  }

  /** Close, and the arrows at the sides. */
  private drawEdgeTags({ close, arrows }: ScrapbookLayout, tags: Tags): void {
    const { here } = this.motion;
    if (tabOf(here) === 'zombies')
      for (const [id, word, by, to] of [
        ['prev', 'Previous', -1, 'left'],
        ['next', 'Next', 1, 'right'],
      ] as const) {
        const other = this.spreads.beside(here, by);
        const name = `${word} ${(other ?? here).kind === 'guest' ? 'zombie' : 'page'}`;
        const onPress = () => this.turnPage(by);
        tags.arrow({ id, name, disabled: !other, onPress }, to, arrows[to], arrows.y, arrows.w);
      }
    const onPress = () => this.close();
    tags.text({ id: 'close', name: 'Close', text: 'Close', onPress }, close.x, close.y);
  }

  private readonly keep: Keep = (key, make) => kept(this.kept, key, make);
  private readonly keepPage: Keep = (key, make) => kept(this.pages, key, make);

  /**
   * What a screen reader finds: the photos, all about the zombie shown, the settings, or the stats.
   * Those go up all the time while the diner runs, so they are said as they were when the page was
   * opened.
   */
  private describe(book: Printed): void {
    const { kind } = this.motion.here;
    if (kind === 'stats' && this.described === kind) return;
    this.described = kind;
    const lines = this.wordsFor(book);
    const text = lines.map((line) => (line.endsWith('.') ? line : `${line}.`)).join(' ');
    if (this.words.textContent !== text) this.words.textContent = text;
  }

  private wordsFor({ guests, stats, settings }: Printed): string[] {
    const { here } = this.motion;
    if (here.kind === 'photos')
      return ['Zombies', metWords(guests), photosWords(here.n, this.spreads)];
    if (here.kind === 'stats') return statWords(stats);
    if (here.kind === 'settings') return settingsWords(settings);
    const guest = here.kind === 'guest' && guests[here.i];
    if (!guest) return [];
    const number = `Number ${here.i + 1} of ${guests.length}`;
    if (!isMet(guest)) return [number, 'Has not been in yet'];
    const favorite = guest.dish.known ? guest.dish.name : 'not known yet';
    return [
      number,
      guest.name,
      `${favoriteWords(guest.id)}: ${favorite}`,
      `Came in ${cameInWords(guest.times)}`,
      guest.about,
    ];
  }
}

function kept(pictures: Map<string, Art>, key: string, make: () => Art): Art {
  const art = pictures.get(key) ?? make();
  pictures.set(key, art);
  return art;
}

async function loadScrapbook(): Promise<ScrapbookPictures> {
  const favorites = ZOMBIE_ENTRIES.map(({ favorite }) => favorite);
  const [art, zombies, dishes] = await Promise.all([
    loadPictures(ENCYCLOPEDIA_IMAGES, encyclopediaImageUrl),
    Promise.all(ZOMBIE_SPRITES.map((id) => loadFrames(id, [id], stillOf))),
    loadPictures(
      favorites.filter((id) => !isSecretDish(id)),
      dishImageUrl,
    ),
  ]);
  const zombie = Object.assign({}, ...zombies) as Record<ZombieSprite, Art>;
  return { art, zombies: zombie, dishes };
}

const stillOf = (id: ZombieSprite): string => `walk-se-${STILLS[id] ?? 0}`;
