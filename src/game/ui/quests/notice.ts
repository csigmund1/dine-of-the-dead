import { CHAPTERS, isQuestDone, type QuestSize } from '../../../sim/quests';
import type { Art } from '../canvasArt';
import { COIN, drawText, textWidth, wrapText } from '../shelf/font';
import type { Fill, Rect } from '../shelf/pixels';
import type { Tags } from '../tags';
import { drawNail, drawSheet, drawStamp } from './boardArt';
import type { QuestLayout } from './layout';
import { questTask, questTitle } from './questWords';
import type { Notice } from './status';

const SIZE_NAMES: Record<QuestSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' };
const WRITING = '#2a1f33';
const LINE = 10;
/** The room for the size and the pay at a sheet's top, and for the bar at its foot. */
const HEAD = 16;
const FOOT = 27;
/** How much of a wide sheet its picture takes. */
const PICTURE_W = 38;

/** What is written on a sheet `w` by `h`, and where: it has to fit every quest there can be. */
export function noticeText(
  { size, quest, xp }: Notice,
  { w, h }: Pick<Rect, 'w' | 'h'>,
  look: QuestLayout['sheetLook'],
) {
  const isStory = quest.chapter !== null;
  const isTight = w < 100;
  const pad = isStory && !isTight ? 8 : 6;
  const inside = w - 2 * pad;
  const width = look === 'wide' ? inside - PICTURE_W : inside;
  const gap = look === 'words' ? 0 : 2;
  const title = wrapText(questTitle(quest), width, true);
  const task = wrapText(questTask(quest), width);
  return {
    pad,
    inside,
    width,
    title,
    task,
    /** The height of the title and the task, and of all there is between the head and the foot. */
    textH: (title.length + task.length) * LINE + gap,
    gap,
    room: h - HEAD - FOOT,
    label: isStory
      ? {
          text: isTight ? `Story ${quest.chapter}` : `Story ${quest.chapter} of ${CHAPTERS.length}`,
          bold: !isTight,
        }
      : { text: SIZE_NAMES[size], bold: false },
    pay: `+${xp} XP`,
  };
}

export interface NoticePress {
  onCollect: () => void;
  onSwap: () => void;
}

interface NoticeScene {
  context: CanvasRenderingContext2D;
  fill: Fill;
  look: QuestLayout['sheetLook'];
  picture: Art | null;
  isStamped: boolean;
}

/** A notice nailed to the board at `rect`; its tag is drawn apart, over all of them. */
export function drawNotice(
  { context, fill, look, picture, isStamped }: NoticeScene,
  notice: Notice,
  rect: Rect,
): void {
  const { quest } = notice;
  const { x, y, w, h } = rect;
  const isStory = quest.chapter !== null;
  const text = noticeText(notice, rect, look);
  const { pad, inside, title, task, textH, label, pay } = text;
  const left = x + pad;
  const centre = x + w / 2;
  drawSheet(fill, rect, isStory);
  drawText(fill, label.text, left, y + 6, isStory ? '#7b365c' : '#66543c', { bold: label.bold });
  drawText(fill, pay, x + w - pad - textWidth(pay, true) - 1, y + 6, '#35552f', { bold: true });

  const spare = text.room - textH;
  let line = y + h - FOOT - textH;
  if (look !== 'tall') line = y + 19 - Math.max(0, 3 - Math.max(0, spare));
  if (picture && look === 'wide') {
    const top = Math.round(y + HEAD + (text.room - picture.height) / 2);
    context.drawImage(picture, left + 16 - (picture.width >> 1), top);
  } else if (picture && look === 'tall' && spare > picture.height) {
    const top = Math.round(y + 15 + (spare - picture.height) / 2);
    context.drawImage(picture, Math.round(centre - picture.width / 2), top);
  } else if (look === 'tall') line = y + 19 + Math.max(0, Math.round(spare / 2));
  const write = (words: string, bold: boolean): void => {
    const middle = Math.round(centre - textWidth(words, bold) / 2);
    const at = look === 'tall' ? middle : look === 'wide' ? left + PICTURE_W : left;
    drawText(fill, words, at, line, WRITING, { bold });
    line += LINE;
  };
  for (const words of title) write(words, true);
  line += text.gap;
  for (const words of task) write(words, false);

  drawBar(fill, left, y + h - 23, inside, notice);
  if (isStamped) drawStamp(fill, centre, y + (h >> 1) - 14, 'Paid');
  drawNail(fill, x + (w >> 1), y + 1);
}

function drawBar(fill: Fill, x: number, y: number, inside: number, { quest }: Notice): void {
  const count = `${quest.have}/${quest.need}`;
  const w = inside - textWidth(count) - 5;
  const done = isQuestDone(quest);
  fill(x, y, w, 7, WRITING);
  fill(x + 1, y + 1, w - 2, 5, '#a7a5a3');
  const filled = Math.round((w - 2) * (quest.have / quest.need));
  fill(x + 1, y + 1, filled, 5, done ? '#5a7f3a' : '#6b4473');
  fill(x + 1, y + 1, filled, 1, done ? '#8aaa4a' : '#9a6a9e');
  drawText(fill, count, x + w + 5, y, WRITING);
}

/** The tag over a notice's lower edge: Collect, or Swap; a chapter under way has none. */
export function drawNoticeTag(
  tags: Tags,
  { size, quest, xp, swap }: Notice,
  { x, y, w, h }: Rect,
  { onCollect, onSwap }: NoticePress,
): void {
  const [middle, top] = [x + w / 2, y + h - 7];
  const title = questTitle(quest);
  if (isQuestDone(quest))
    tags.text(
      {
        id: `collect-${size}`,
        name: `Collect ${xp} XP for ${title}`,
        text: 'Collect',
        bold: true,
        onPress: onCollect,
      },
      middle,
      top,
    );
  else if (swap.result !== 'story')
    tags.text(
      {
        id: `swap-${size}`,
        name: `Swap ${title} for another, ${swap.price} coins`,
        text: `Swap ${COIN}${swap.price}`,
        dull: swap.result === 'notEnoughCoins',
        onPress: onSwap,
      },
      middle,
      top,
    );
}
