import './quests.css';
import { isQuestDone, type QuestSize } from '../../../sim/quests';
import { formatCoins } from '../../format';
import { reducedMotion } from '../../preferences';
import { fillOn, picture, wiped, type Art } from '../canvasArt';
import { el } from '../dom';
import { clamp } from '../easing';
import { HitLayer } from '../hitLayer';
import { COIN, drawText, textWidth } from '../shelf/font';
import { GOLD, INK, type Fill, type Rect } from '../shelf/pixels';
import { Tags } from '../tags';
import { paintBoard } from './boardArt';
import { questLayout, type QuestLayout } from './layout';
import { drawNotice, drawNoticeTag } from './notice';
import { QuestPictures } from './pictures';
import { QuestMotion, type Line } from './questMotion';
import {
  idleLine,
  paidLine,
  QUEST_GIVER,
  questTask,
  questTitle,
  shortOfCoins,
  swappedLine,
  tellingLines,
} from './questWords';
import { drawSpeech } from './speech';
import { isFirstMeeting, type Notice, type QuestStatus } from './status';

export interface QuestActions {
  /** Takes a finished quest's XP; each says whether it could. */
  onCollectQuest: (size: QuestSize) => boolean;
  onSwapQuest: (size: QuestSize) => boolean;
  /** The oldest part of the story there was to tell has been told. */
  onTold: () => void;
}

const FACES = { still: 'digby', blink: 'digby-blink', talk: 'digby-talk' } as const;
const CORNER = { x: 0, y: 0 };
/** How dark the diner is behind the board. */
const DIMMED = 0.62;

/**
 * The quest board: Digby's notice board comes down over the diner with three notices on it, and he
 * stands beside it with something to say. Everything is drawn on one canvas that fills the window,
 * with real buttons over what can be pressed (hitLayer.ts). It holds no rules: it shows a
 * QuestStatus and reports presses.
 */
export class QuestView {
  private readonly canvas = el('canvas', {
    className: 'quest-canvas window-canvas',
    'aria-hidden': 'true',
  });
  private readonly dialog = el('div', {
    className: 'quests window-picture on-picture',
    role: 'dialog',
    'aria-label': 'Quests',
    tabindex: '-1',
  });
  private readonly words = el('p', { className: 'visually-hidden', 'aria-live': 'polite' });
  private readonly list = el('ul', { className: 'visually-hidden' });
  private readonly hits: HitLayer;
  private readonly motion = new QuestMotion();
  private readonly pictures = new QuestPictures();
  private layout: QuestLayout | null = null;
  /** The window's size the layout and the board's picture are for. */
  private window = '';
  private board: Art | null = null;
  private read: (() => QuestStatus) | null = null;
  /** Goes through what Digby says when there is no story to tell. */
  private chat = 0;
  private lastMs = 0;
  /** What it was last drawn from, to draw it again only when that has changed. */
  private drawn = '';
  private returnFocus: HTMLElement | null = null;

  constructor(
    private readonly parent: HTMLElement,
    private readonly actions: QuestActions,
  ) {
    this.dialog.append(this.words, this.list);
    this.hits = new HitLayer(this.dialog);
    window.addEventListener('keydown', this.onKey);
    void this.pictures.load();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.canvas.remove();
    this.dialog.remove();
  }

  show(): void {
    const { motion, read } = this;
    if (motion.isOpen || !read) return;
    motion.show();
    motion.say([]);
    this.speak(idleLine(this.chat++));
    this.returnFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.parent.append(this.canvas, this.dialog);
    this.dialog.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.motion.isOpen) return;
    this.motion.close();
    if (this.dialog.contains(document.activeElement)) this.returnFocus?.focus();
    this.canvas.remove();
    this.dialog.remove();
    this.drawn = '';
  }

  /** Moves and draws it; called every frame. `read` looks the quests up. */
  update(read: () => QuestStatus, nowMs: number): void {
    this.read = read;
    const ms = clamp(nowMs - this.lastMs, 0, 50);
    this.lastMs = nowMs;
    const { digby } = this.pictures;
    if (!this.motion.isOpen || !digby) return;
    this.motion.step(ms, reducedMotion());
    this.draw(digby, this.fitted(), read());
  }

  private fitted(): QuestLayout {
    const { innerWidth, innerHeight } = window;
    const size = `${innerWidth} ${innerHeight}`;
    if (!this.layout || size !== this.window) {
      this.window = size;
      this.layout = questLayout(innerWidth, innerHeight);
      const { board } = this.layout;
      this.board = picture(board.w, board.h, (_, fill) => paintBoard(fill, board));
    }
    return this.layout;
  }

  // --- What the player does ---

  private collect(notice: Notice): void {
    if (!this.actions.onCollectQuest(notice.size)) return;
    this.motion.leave(notice.size, notice, true);
    this.speak(paidLine(this.chat++));
  }

  private swap(notice: Notice, coins: number): void {
    const { size, swap } = notice;
    if (swap.result === 'notEnoughCoins') return this.speak(shortOfCoins(swap.price, coins));
    if (!this.actions.onSwapQuest(size)) return;
    this.motion.leave(size, notice, false);
    this.speak(swappedLine(this.chat++));
  }

  /** Says `ordinary`, unless there is some of the story to tell: that comes first, and is not cut short. */
  private speak(ordinary: string): void {
    const { motion, read } = this;
    if (!read) return;
    const fresh = read()
      .toTell.slice(motion.untold)
      .flatMap((telling) => {
        const lines = tellingLines(telling);
        return lines.map((text, i): Line => ({ text, endsTelling: i === lines.length - 1 }));
      });
    if (motion.untold > 0) return motion.add(fresh);
    motion.say(fresh.length > 0 ? fresh : [{ text: ordinary }]);
    this.hear();
  }

  private readonly next = (): void => {
    if (this.motion.next()) this.hear();
  };

  /** A part of the story is told once its last line is up. */
  private hear(): void {
    const { motion, read } = this;
    if (!motion.line?.endsTelling || !read) return;
    const wasMeeting = isFirstMeeting(read());
    this.actions.onTold();
    if (wasMeeting) motion.putUpAll();
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!this.motion.isOpen || event.defaultPrevented) return;
    if (event.key === 'Escape') this.close();
    else if (event.key === 'Enter' && document.activeElement === this.dialog) this.next();
    else return;
    event.preventDefault();
  };

  // --- Drawing ---

  private draw(
    digby: NonNullable<QuestPictures['digby']>,
    layout: QuestLayout,
    status: QuestStatus,
  ): void {
    const { motion, pictures } = this;
    const { touched } = this.hits;
    const { face, shown, spoken } = motion;
    const sheets = layout.sheets.flatMap((rect, i) => {
      const notice = status.notices[i];
      if (!notice || isFirstMeeting(status)) return [];
      const off = { down: layout.screen.h - rect.y + 10, up: rect.y + rect.h };
      const y = rect.y + motion.offset(notice.size, off);
      return [{ rect: { ...rect, y }, now: notice, shown: motion.oldOn(notice.size) ?? notice }];
    });
    const drawn = JSON.stringify([
      [this.window, status, sheets, touched, pictures.loaded, shown, face],
      [motion.lines, motion.at, Math.floor(spoken)],
      sheets.map(({ now }) => [motion.isStill(now.size), motion.isStamped(now.size)]),
    ]);
    if (drawn === this.drawn) return;
    this.drawn = drawn;

    const context = wiped(this.canvas, layout);
    const { w, h } = layout.screen;
    const fill = fillOn(context);
    context.globalAlpha = DIMMED * shown;
    fill(0, 0, w, h, INK);
    context.globalAlpha = 1;
    // The board comes down as one thing; it can be used once it is in its place.
    const tags = new Tags(fill, motion.isReady ? touched : null);
    context.save();
    context.translate(0, -Math.round((1 - shown) ** 3 * h));
    if (this.board) context.drawImage(this.board, layout.board.x, layout.board.y);
    const figure = digby[FACES[face]];
    if (layout.digby) context.drawImage(figure, layout.digby.x, layout.digby.y);
    for (const sheet of sheets) this.drawSheet(context, fill, tags, layout, sheet, status);
    const scene = { context, fill, tags, layout, motion, digby: figure };
    drawSpeech(scene, this.next);
    if (layout.coins) drawCoins(fill, layout.coins, status.coins);
    const close = { id: 'close', name: 'Close', text: 'Close', onPress: () => this.close() };
    tags.text(close, layout.close.x, layout.close.y);
    context.restore();
    this.hits.sync(tags.hits, CORNER, layout);
    this.describe(status);
  }

  private drawSheet(
    context: CanvasRenderingContext2D,
    fill: Fill,
    tags: Tags,
    { sheetLook: look, bigPictures }: QuestLayout,
    { rect, now, shown }: { rect: Rect; now: Notice; shown: Notice },
    { coins }: QuestStatus,
  ): void {
    const { motion, pictures } = this;
    const art = look === 'words' ? null : pictures.of(shown.quest.goal, bigPictures);
    const isStamped = motion.isStamped(now.size);
    drawNotice({ context, fill, look, picture: art, isStamped }, shown, rect);
    if (!motion.isStill(now.size)) return;
    const press = { onCollect: () => this.collect(now), onSwap: () => this.swap(now, coins) };
    drawNoticeTag(tags, now, rect, press);
  }

  /** What a screen reader finds: what Digby says, the coins and the notices. */
  private describe(status: QuestStatus): void {
    const words = `${QUEST_GIVER} says: ${this.motion.line?.text ?? ''}`;
    if (this.words.textContent !== words) this.words.textContent = words;
    const notices = isFirstMeeting(status) ? [] : status.notices.map(spokenNotice);
    const lines = [...notices, `You have ${formatCoins(status.coins)} coins.`];
    if (this.list.textContent === lines.join('')) return;
    this.list.replaceChildren(...lines.map((textContent) => el('li', { textContent })));
  }
}

const spokenNotice = ({ size, quest, xp }: Notice): string => {
  const kind = quest.chapter === null ? size : `story, chapter ${quest.chapter}`;
  const done = isQuestDone(quest) ? 'Done' : `${quest.have} of ${quest.need}`;
  return `${questTitle(quest)} (${kind}): ${questTask(quest)}. ${done}. ${xp} XP.`;
};

function drawCoins(fill: Fill, { x, y }: { x: number; y: number }, coins: number): void {
  const text = `${COIN}${formatCoins(coins)}`;
  const left = Math.round(x - textWidth(text, true) / 2);
  drawText(fill, text, left, y, GOLD, { bold: true, outline: INK });
}
