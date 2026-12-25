/**
 * A before-and-after review page for animations: one offline HTML file with the real frames in it.
 * The page itself is review.html; this fills in its data.
 */
export interface ReviewText {
  title: string;
  intro: string[];
  /** Notes at the end that cover every sprite. */
  notes: string[];
  sprites: Array<{
    name: string;
    /** Sprite names in art/sprites.json. */
    before: string;
    after: string;
    /** The editable file, from the repo root. */
    source: string;
    /** Animations with their direction, e.g. "walk-se". */
    animations: string[];
    /** The figure's walking speed in the game, for the walk over the floor. */
    tilesPerSecond: number;
    /** Which old frame each new frame's legs come from ("5", "9*" for an altered one). */
    from?: Record<string, string[]>;
    findings: Array<{ problem: string; fix: string }>;
    numbers: Array<{ what: string; before: string; after: string }>;
    limits: string[];
    /** The blind reviewer's remarks that were left as they are, word for word, and why. */
    answers?: Record<string, string>;
  }>;
}

export interface Clip {
  fps: number;
  anchor: { x: number; y: number };
  width: number;
  height: number;
  /** Where the frames are, from the repo root, for the page's links. */
  path: string;
  /** Each frame as a PNG data URI. */
  frames: string[];
}

/** Puts the review's text and clips into the page. `clip` loads a sprite's animation. */
export function reviewPage(
  template: string,
  review: ReviewText,
  clip: (sprite: string, animation: string) => Clip,
): string {
  const data = {
    ...review,
    sprites: review.sprites.map((s) => ({
      ...s,
      clips: s.animations.map((animation) => ({
        animation,
        before: clip(s.before, animation),
        after: clip(s.after, animation),
      })),
    })),
  };
  // "<" is escaped so that no text can close the script element.
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  const slot = '/*REVIEW*/ null';
  if (!template.includes(slot)) throw new Error(`The review template has no "${slot}"`);
  return template.replace(slot, () => json);
}
