import type { Rect } from '../shelf/pixels';

/** Where everything on the quest board's screen stands, in its own pixels, for every window. No drawing. */
export interface QuestLayout {
  scale: number;
  screen: { w: number; h: number };
  /** The board with its roof, and how far its posts reach below it. */
  board: Rect & { roof: number; foot: number };
  /** The three sheets, small to large. */
  sheets: readonly Rect[];
  /** Which way a sheet is laid out: picture over words, picture beside them, or words only. */
  sheetLook: 'tall' | 'wide' | 'words';
  /** Whether there is room for a dish at twice its size. */
  bigPictures: boolean;
  /** Where Digby stands, or null when he is a portrait on his note, or there is no room even for that. */
  digby: { x: number; y: number } | null;
  hasPortrait: boolean;
  speech: Rect;
  close: { x: number; y: number };
  /** The middle and top of the coins, where there is room for them. */
  coins: { x: number; y: number } | null;
}

type Fixed = Omit<QuestLayout, 'scale' | 'screen'>;

/** The sizes each layout was drawn for. */
const DESK = { w: 640, h: 360 };
const LOW = { w: 422, h: 195 };
const UPRIGHT = { w: 195, h: 422 };
/** Less than this and the desk's layout does not fit. */
const DESK_LEAST = { w: 590, h: 300 };
/** Digby stands beside a low board from this width on. */
const LOW_WITH_DIGBY = 412;
/** An upright window lower than this has no room for pictures. */
const UPRIGHT_LEAST = 420;

const row = (x: number, y: number, w: number, h: number, gap: number): Rect[] =>
  [0, 1, 2].map((i) => ({ x: x + i * (w + gap), y, w, h }));
const stack = (x: number, y: number, w: number, h: number, gap: number): Rect[] =>
  [0, 1, 2].map((i) => ({ x, y: y + i * (h + gap), w, h }));

const desk = (): Fixed => ({
  board: { x: 144, y: 18, w: 436, h: 236, roof: 22, foot: 44 },
  sheets: row(160, 50, 128, 126, 10),
  sheetLook: 'tall',
  bigPictures: true,
  digby: { x: 52, y: 110 },
  hasPortrait: false,
  speech: { x: 76, y: 240, w: 400, h: 54 },
  close: { x: 528, y: 276 },
  coins: { x: 528, y: 256 },
});

const low = (): Fixed => ({
  board: { x: 84, y: 3, w: 334, h: 160, roof: 14, foot: 14 },
  sheets: row(99, 20, 95, 112, 10),
  sheetLook: 'tall',
  bigPictures: false,
  digby: { x: -14, y: 17 },
  hasPortrait: false,
  speech: { x: 6, y: 151, w: 350, h: 38 },
  close: { x: 385, y: 166 },
  coins: null,
});

/** A small phone on its side: the board takes the whole width, so Digby is on his note. */
function lowAndNarrow(width: number): Fixed {
  const w = width - 4;
  const x = (LOW.w - w) >> 1;
  const each = Math.floor((w - 42) / 3);
  return {
    ...low(),
    board: { x, y: 3, w, h: 160, roof: 14, foot: 14 },
    sheets: row(x + ((w - 3 * each - 20) >> 1), 20, each, 112, 10),
    digby: null,
    hasPortrait: true,
    speech: { x: x + 2, y: 151, w: w - 54, h: 38 },
    close: { x: x + w - 25, y: 166 },
  };
}

const upright = (): Fixed => ({
  board: { x: 4, y: 12, w: 187, h: 330, roof: 22, foot: 14 },
  sheets: stack(19, 42, 157, 86, 12),
  sheetLook: 'wide',
  bigPictures: true,
  digby: null,
  hasPortrait: true,
  speech: { x: 8, y: 338, w: 179, h: 52 },
  close: { x: 164, y: 406 },
  coins: null,
});

/** `h` is under UPRIGHT_LEAST: the sheets close up, without pictures, and so does Digby's note. */
function uprightAndLow(h: number, w: number): Fixed {
  const note = Math.min(179, w - 6);
  const speech = { x: (UPRIGHT.w - note) >> 1, y: h - 58, w: note, h: 38 };
  const each = Math.floor((speech.y - 9 - 20 - 16) / 3);
  const wide = Math.min(157, w - 32);
  const board = Math.min(187, w - 4);
  return {
    ...upright(),
    board: { x: (UPRIGHT.w - board) >> 1, y: 2, w: board, h: speech.y + 2, roof: 14, foot: 8 },
    sheets: stack((UPRIGHT.w - wide) >> 1, 20, wide, each, 8),
    sheetLook: 'words',
    hasPortrait: false,
    speech,
    close: { x: (UPRIGHT.w + w) / 2 - 31, y: h - 15 },
  };
}

/** Moves a layout drawn for one size to the middle of a window of another. */
function moved(fixed: Fixed, dx: number, dy: number): Fixed {
  const by = <T extends { x: number; y: number }>(at: T): T => ({
    ...at,
    x: at.x + dx,
    y: at.y + dy,
  });
  return {
    ...fixed,
    board: by(fixed.board),
    sheets: fixed.sheets.map(by),
    digby: fixed.digby && by(fixed.digby),
    speech: by(fixed.speech),
    close: by(fixed.close),
    coins: fixed.coins && by(fixed.coins),
  };
}

/** `width` and `height` are the window's, in screen pixels. */
export function questLayout(width: number, height: number): QuestLayout {
  const isUpright = height > width;
  const [least, most] = isUpright ? [180, 400] : [DESK_LEAST.w, DESK_LEAST.h];
  const scale = Math.max(2, Math.min(Math.floor(width / least), Math.floor(height / most)));
  const screen = { w: Math.ceil(width / scale), h: Math.ceil(height / scale) };
  const { w, h } = screen;
  const middle = (size: number, drawnFor: number): number => Math.round((size - drawnFor) / 2);
  let fixed: Fixed;
  if (isUpright && h < UPRIGHT_LEAST) fixed = moved(uprightAndLow(h, w), middle(w, UPRIGHT.w), 0);
  else if (isUpright) fixed = moved(upright(), middle(w, UPRIGHT.w), middle(h, UPRIGHT.h));
  else if (w >= DESK_LEAST.w && h >= DESK_LEAST.h)
    fixed = moved(desk(), middle(w, DESK.w), Math.max(-16, middle(h, DESK.h)));
  else
    fixed = moved(
      w >= LOW_WITH_DIGBY ? low() : lowAndNarrow(w),
      middle(w, LOW.w),
      middle(h, LOW.h),
    );
  return { scale, screen, ...fixed };
}
