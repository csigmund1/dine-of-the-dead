// Imports a zombie customer's PixelLab export into 48×52 frames for art/final/<look>.
// Usage: node art/tools/import-zombie.cjs <export dir> <out dir> [look: a key of LOOKS]
// zombie (export `Zombie_customer_48`): the walk is two PixelLab animations (user's pick,
// 2026-12-09): the sluggish rhythmic one facing the viewer (SE), the lurch dragging the trailing
// leg walking away (NE). The eat loop keeps 8 frames per view: NE's 9th repeats the start of the
// reach, so the loop ends on its 8th.
// zombie-blonde (export `A_female_zombie_with_long_messy_golden_blonde_hair`, 2026-12-13): one
// lurch walk for both views and the pull-to-the-mouth eat, both at their full 13 frames (each
// 13th→1st seam is no bigger than an ordinary step).
//
// The frames are 52 px tall (the zombie's walk is up to 48 px tall and its seated reach 49, more
// than a 48×48 frame holds with the feet on row 45). Animation canvases (64 or 68 px) are first
// matched to their rotation's 48×48 window. Standing frames (idle, walk) have their lowest foot
// put on row 49 (anchor y 50), the walk moved `walkDx` px right (see LOOKS) so its feet centre on
// the anchor; seated frames (sit, eat) keep PixelLab's placement, their 48×48 window 4 px down, as
// the game draws them with their feet on the chair tile's floor point.
// Frames are copied, never redrawn.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const path = require('path');

const [src, out, look = 'zombie'] = process.argv.slice(2);
if (!src || !out) throw new Error('Usage: import-zombie.cjs <export dir> <out dir> [look]');
const H = 52;
const DROP = 4; // the 48×48 rotation's place in the taller frame
const FEET_LINE = 50; // anchor y: feet end on row 49
const OUTLINE = [0x0e, 0x0b, 0x14, 255]; // the palette's outline black
const DIRS = { se: 'south-east', ne: 'north-east' };
/**
 * Per look: the blank columns added on each side of the 48 px wide rotation (the frame is
 * 48 + 2 × pad wide, anchor x 24 + pad), the walk's state folder and the start of each view's
 * walk animation folder name, how far the walk moves right to centre its feet on the anchor,
 * and each view's eat animation. `walkFrames` and `eatFrames` cut those short (default: every
 * frame); `walkNudge` moves single walk frames sideways (view → frame → px); `outline` lists
 * pixels of a finished frame to paint outline black (frame name → [x, y]s).
 */
const LOOKS = {
  zombie: {
    walkState: 'Walking_with_one_leg',
    walks: { se: 'The_zombie_moves', ne: 'Lurch_forward' },
    pad: 0,
    walkDx: 1,
    eats: { se: 'Reach', ne: 'Reach' },
    eatFrames: 8,
  },
  'zombie-blonde': {
    walkState: 'Lurch_forward_with_a',
    walks: { se: 'Lurch_forward', ne: 'Lurch_forward' },
    pad: 4, // its walk reaches far forward: 56 px frames, so the centred walk keeps its hands
    walkDx: 4,
    eats: { se: 'Pull_both_hands', ne: 'Pull_both_hands' },
  },
  // Police officer (2026-12-13, made through the MCP the blonde's way; export rebuilt from the
  // character zip in art/review/zombie-cop-export): lurch walk and pull-to-the-mouth eat, 13 each.
  'zombie-cop': {
    walkState: 'Lurch_forward_with_a',
    // The user's walk from the web UI (2026-12-14), replacing the MCP one (`Lurch_forward_…`).
    walks: { se: 'Walking_forward', ne: 'Walking_forward' },
    pad: 4,
    walkDx: 3,
    eats: { se: 'Pull_both_hands', ne: 'Pull_both_hands' },
  },
  // Dentist (2026-12-15, made through the MCP from the blonde's Idle, recoloured by the user;
  // export in art/review/zombie-dentist-export-final).
  'zombie-dentist': {
    walkState: 'Lurch_forward_with_a',
    // The back views are second tries (2026-12-15): the first eat kicked a leg out behind.
    walks: { se: 'walk', ne: 'back-walk' },
    walkFrames: 11, // the step is over by then: later frames replay its start and the loop jumps
    pad: 4,
    walkDx: 5,
    walkNudge: { ne: { 2: -1, 5: 1, 9: -1 } }, // half a pixel past the feet check without it
    eats: { se: 'eat', ne: 'back-eat' },
    // PixelLab left gaps in the outline at the waist, pale specks that flashed as she walked.
    outline: {
      'walk-ne-0': [
        [35, 29],
        [35, 30],
        [35, 31],
      ],
      'walk-ne-8': [[35, 29]],
      'walk-ne-9': [
        [34, 30],
        [34, 31],
        [34, 32],
      ],
      'walk-ne-10': [
        [35, 32],
        [35, 33],
      ],
    },
  },
};
const LOOK = LOOKS[look];
if (!LOOK) throw new Error(`Unknown look ${look}: ${Object.keys(LOOKS).join(', ')}`);
const W = 48 + 2 * LOOK.pad;

const read = (f) => PNG.sync.read(fs.readFileSync(f));
const opaque = (p, x, y) =>
  x >= 0 && y >= 0 && x < p.width && y < p.height && p.data[(y * p.width + x) * 4 + 3] > 127;

/** The offset of the 48×48 window of `canvas` whose silhouette best matches `ref`. */
function window48(ref, canvas) {
  let best = { score: -1, ox: 0, oy: 0 };
  for (let oy = 0; oy <= canvas.height - 48; oy++)
    for (let ox = 0; ox <= canvas.width - 48; ox++) {
      let score = 0;
      for (let y = 0; y < 48; y++)
        for (let x = 0; x < 48; x++)
          if (opaque(ref, x, y) === opaque(canvas, x + ox, y + oy)) score++;
      if (score > best.score) best = { score, ox, oy };
    }
  return best;
}

/** Copies `canvas` into a W×H frame so canvas (ox, oy) lands at frame (dx, dy). Reports losses. */
function place(canvas, ox, oy, dx, dy, name) {
  const frame = new PNG({ width: W, height: H });
  let lost = 0;
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      if (!opaque(canvas, x, y)) continue;
      const fx = x - ox + dx + LOOK.pad;
      const fy = y - oy + dy;
      if (fx < 0 || fy < 0 || fx >= W || fy >= H) {
        lost++;
        continue;
      }
      canvas.data.copy(
        frame.data,
        (fy * W + fx) * 4,
        (y * canvas.width + x) * 4,
        (y * canvas.width + x) * 4 + 4,
      );
    }
  if (lost) console.log(`${name}: ${lost} px lost outside the frame`);
  return frame;
}

const lowestRow = (p) => {
  for (let y = p.height - 1; y >= 0; y--)
    for (let x = 0; x < p.width; x++) if (opaque(p, x, y)) return y;
  return -1;
};

function write(name, frame) {
  for (const [x, y] of LOOK.outline?.[name] ?? []) frame.data.set(OUTLINE, (y * W + x) * 4);
  fs.writeFileSync(path.join(out, `${name}.png`), PNG.sync.write(frame));
}

/** Frames of an animation folder for one direction, in order, with the window that fits them. */
function animation(state, prefix, dir) {
  const anims = path.join(src, state, 'animations');
  const folder = fs.readdirSync(anims).find((f) => f.startsWith(prefix));
  if (!folder) throw new Error(`No ${prefix}* animation in ${anims}`);
  const dirPath = path.join(anims, folder, DIRS[dir]);
  const frames = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => read(path.join(dirPath, f)));
  const ref = read(path.join(src, state, 'rotations', `${DIRS[dir]}.png`));
  const { ox, oy } = window48(ref, frames[0]);
  return frames.map((canvas) => ({ canvas, ox, oy }));
}

/**
 * Standing: the lowest foot on the anchor line (row FEET_LINE - 1), shifted `dx` px sideways.
 * Measured on the canvas, not a placed frame, where a foot below the frame's bottom is cut off.
 */
function standing(name, { canvas, ox, oy }, dx) {
  const dy = FEET_LINE - 1 - (lowestRow(canvas) - oy);
  write(name, place(canvas, ox, oy, dx, dy, name));
}

fs.mkdirSync(out, { recursive: true });
for (const dir of Object.keys(DIRS)) {
  const idle = read(path.join(src, 'Idle', 'rotations', `${DIRS[dir]}.png`));
  standing(`idle-${dir}-0`, { canvas: idle, ox: 0, oy: 0 }, 0);
  animation(LOOK.walkState, LOOK.walks[dir], dir)
    .slice(0, LOOK.walkFrames)
    .forEach((f, i) =>
      standing(`walk-${dir}-${i}`, f, LOOK.walkDx + (LOOK.walkNudge?.[dir]?.[i] ?? 0)),
    );
  // Seated: the rotation is the still `sit`; `eat` is the reach to the mouth, looped.
  const sit = read(path.join(src, 'sitting_down_as_if_s', 'rotations', `${DIRS[dir]}.png`));
  write(`sit-${dir}-0`, place(sit, 0, 0, 0, DROP, `sit-${dir}`));
  animation('sitting_down_as_if_s', LOOK.eats[dir], dir)
    .slice(0, LOOK.eatFrames)
    .forEach(({ canvas, ox, oy }, i) =>
      write(`eat-${dir}-${i}`, place(canvas, ox, oy, 0, DROP, `eat-${dir}-${i}`)),
    );
}
