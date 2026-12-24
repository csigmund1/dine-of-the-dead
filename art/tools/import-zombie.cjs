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
const OUTLINE = [0x0e, 0x0b, 0x14, 255]; // the palette's outline black
const DIRS = { se: 'south-east', ne: 'north-east' };
/** The folder names of an export that holds a look's approved frames only (2026-12-23). */
const APPROVED = {
  walkState: 'walking',
  sitState: 'sit',
  walks: { se: 'walk', ne: 'walk' },
  eats: { se: 'eat', ne: 'eat' },
};

/**
 * Per look: the blank columns added on each side of the 48 px wide rotation (the frame is
 * 48 + 2 × pad wide, anchor x 24 + pad), the walk's state folder and the start of each view's
 * walk animation folder name, how far the walk moves right to centre its feet on the anchor,
 * and each view's eat animation. `walkFrames` and `eatFrames` cut those short (default: every
 * frame); `walkNudge` moves single walk frames sideways (view → frame → px); `outline` lists
 * pixels of a finished frame to paint outline black (frame name → [x, y]s); `mirroredBacks`
 * lists the state folders whose `north-east` came back facing left: their back view is
 * `north-west`, flipped. `greens` repaints greenish pixels by brightness (r + g + b) to the
 * first entry whose limit is above it, for skin and hair that don't come in the cast's colours;
 * `browns` does the same for brownish pixels, so a suit's shades don't snap to stray colours.
 * A look drawn on a bigger canvas than 48 px gives its rotations' `size`, its frames' `height`
 * (default 52; the anchor is 2 px up) and `drop`, how far down seated frames go (default 4).
 */
const LOOKS = {
  zombie: {
    sitState: 'sitting_down_as_if_s',
    walkState: 'Walking_with_one_leg',
    walks: { se: 'The_zombie_moves', ne: 'Lurch_forward' },
    pad: 0,
    walkDx: 1,
    eats: { se: 'Reach', ne: 'Reach' },
    eatFrames: 8,
  },
  'zombie-blonde': {
    sitState: 'sitting_down_as_if_s',
    walkState: 'Lurch_forward_with_a',
    walks: { se: 'Lurch_forward', ne: 'Lurch_forward' },
    pad: 4, // its walk reaches far forward: 56 px frames, so the centred walk keeps its hands
    walkDx: 4,
    eats: { se: 'Pull_both_hands', ne: 'Pull_both_hands' },
  },
  // Police officer (2026-12-13, made through the MCP the blonde's way; export rebuilt from the
  // character zip in art/review/zombie-cop-export): lurch walk and pull-to-the-mouth eat, 13 each.
  'zombie-cop': {
    sitState: 'sitting_down_as_if_s',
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
    sitState: 'sitting_down_as_if_s',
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
  // The High Roller, a VIP (2026-12-20, made through the MCP in `pro` mode from the user's
  // render; the NE walk and SE eat redone by the user in the web UI; export in
  // art/review/zombie-high-roller-user-export).
  'zombie-high-roller': {
    sitState: 'sitting_down_as_if_s',
    walkState: 'Lurch_forward_with_a',
    walks: { se: 'walk', ne: 'walk' },
    pad: 4,
    walkDx: 0,
    eats: { se: 'eat', ne: 'eat' },
    mirroredBacks: ['Idle', 'sitting_down_as_if_s'],
    greens: [
      { below: 100, to: OUTLINE.slice(0, 3) },
      { below: 190, to: [0x27, 0x2f, 0x3b] }, // hair: it would snap to bottle green
      { below: 285, to: [0x3a, 0x36, 0x32] }, // hair shine, the deepest shadow on the skin
      { below: 410, to: [0x73, 0x7a, 0x5f] }, // the cast's three sage skin colours
      { below: 520, to: [0x9a, 0xa6, 0x7b] },
      { below: 570, to: [0xb4, 0xbc, 0x8c] },
      { below: 766, to: [0xf3, 0xf6, 0xef] }, // the whites of the eyes
    ],
    browns: [
      { below: 110, to: OUTLINE.slice(0, 3) },
      { below: 211, to: [0x47, 0x38, 0x31] }, // the suit's three browns
      { below: 302, to: [0x66, 0x54, 0x3c] },
      { below: 766, to: [0x95, 0x7e, 0x54] },
    ],
  },
  // The Glutton, a VIP (2026-12-20, made through the MCP in `pro` mode at 56 px; the walk and the
  // NE eat redone by the user in the web UI; export in art/review/zombie-glutton-user-export).
  'zombie-glutton': {
    size: 56,
    height: 56,
    drop: 3,
    sitState: 'sitting_down_as_if_s',
    walkState: 'Lurch_forward_with_a',
    walks: { se: 'walk', ne: 'walk' },
    pad: 8,
    walkDx: 0,
    walkNudge: { se: { 10: 1 }, ne: { 5: 1 } }, // half a pixel past the feet check without it
    eats: { se: 'eat', ne: 'eat' },
  },
  // The Wandering Chef, a VIP (2026-12-22; see docs/pixellab-notes.md). A taller 64 px look:
  // its base is the approved "Wandering Chef faint mouth v2" (the toque needs the room), its walk
  // the "Walk carrying" state (the arms held out; the pot is a separate prop) and its seat
  // "sitting down as if s" _2 (the second one in the group; the older one is the High Roller's).
  'zombie-wandering-chef': {
    size: 64,
    height: 60,
    pad: 0,
    idleState: 'Wandering_Chef_faint_mouth_v2',
    walkState: 'Walk_carrying',
    sitState: 'sitting_down_as_if_s_2',
    walks: { se: 'walk_pm', ne: 'walk_pm' },
    walkDx: 0,
    eats: { se: 'eat', ne: 'eat' },
  },
  // The Sous-Chef, a VIP (2026-12-21; see docs/pixellab-notes.md). Its states' folders end `_2`.
  'zombie-sous-chef': {
    walkState: 'walking_briskly_with_a_2',
    sitState: 'sitting_down_as_if_s_2',
    walks: { se: 'walk', ne: 'walk' },
    pad: 4,
    walkDx: 0,
    walkNudge: { ne: { 5: 3 } }, // its feet sit 3.5 px left of the anchor without it
    eats: { se: 'eat', ne: 'eat' },
  },
  // Five looks of 2026-12-23 (docs/plans/additional-characters/README.md). Their exports,
  // art/review/zombie-<look>-approved, hold the approved frames only: picked, cleaned and numbered
  // in playing order, so nothing is cut here.
  'zombie-pirate': {
    size: 56,
    height: 56,
    pad: 4,
    drop: 6,
    walkDx: 1,
    ...APPROVED,
  },
  'zombie-astronaut': {
    pad: 4,
    drop: 6,
    walkDx: 1,
    ...APPROVED,
  },
  'zombie-acrobat': {
    pad: 4,
    drop: 6,
    walkDx: 3,
    ...APPROVED,
  },
  'zombie-dj': {
    size: 56,
    height: 56,
    pad: 0,
    drop: 5,
    walkDx: 0,
    ...APPROVED,
  },
  'zombie-clown': {
    size: 72, // he stands and walks on a ball
    height: 60,
    pad: 0,
    drop: -1,
    walkDx: 0,
    ...APPROVED,
  },
};

const LOOK = LOOKS[look];
if (!LOOK) throw new Error(`Unknown look ${look}: ${Object.keys(LOOKS).join(', ')}`);
const SIZE = LOOK.size ?? 48;
const W = SIZE + 2 * LOOK.pad;
const H = LOOK.height ?? 52;
const DROP = LOOK.drop ?? 4; // the rotation's place in the taller frame, when seated
const FEET_LINE = H - 2; // anchor y: feet end on the row above

const read = (f) => PNG.sync.read(fs.readFileSync(f));

function flip(p) {
  const flipped = new PNG({ width: p.width, height: p.height });
  for (let x = 0; x < p.width; x++) PNG.bitblt(p, flipped, x, 0, 1, p.height, p.width - 1 - x, 0);
  return flipped;
}

/** A state's PixelLab direction folder for one of our views, and how to read its pictures. */
function view(state, dir) {
  return dir === 'ne' && LOOK.mirroredBacks?.includes(state)
    ? { direction: 'north-west', readView: (f) => flip(read(f)) }
    : { direction: DIRS[dir], readView: read };
}

/** A state's still picture for one of our views. */
function rotation(state, dir) {
  const { direction, readView } = view(state, dir);
  return readView(path.join(src, state, 'rotations', `${direction}.png`));
}
const opaque = (p, x, y) =>
  x >= 0 && y >= 0 && x < p.width && y < p.height && p.data[(y * p.width + x) * 4 + 3] > 127;

/** The offset of the SIZE×SIZE window of `canvas` whose silhouette best matches `ref`. */
function rotationWindow(ref, canvas) {
  let best = { score: -1, ox: 0, oy: 0 };
  for (let oy = 0; oy <= canvas.height - SIZE; oy++)
    for (let ox = 0; ox <= canvas.width - SIZE; ox++) {
      let score = 0;
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++)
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

/** Repaints a frame's greenish and brownish pixels with the look's `greens` and `browns`. */
function repaint(frame) {
  for (let i = 0; i < frame.data.length; i += 4) {
    const [r, g, b, a] = frame.data.subarray(i, i + 4);
    if (a <= 127) continue;
    const greenish = g >= r && g >= b && g - Math.min(r, b) >= 5;
    const brownish = r > g && r - b >= 8;
    const shades = greenish ? LOOK.greens : brownish ? LOOK.browns : undefined;
    const shade = shades?.find(({ below }) => r + g + b < below);
    if (shade) frame.data.set(shade.to, i);
  }
}

function write(name, frame) {
  repaint(frame);
  for (const [x, y] of LOOK.outline?.[name] ?? []) frame.data.set(OUTLINE, (y * W + x) * 4);
  fs.writeFileSync(path.join(out, `${name}.png`), PNG.sync.write(frame));
}

/** Frames of an animation folder for one direction, in order, with the window that fits them. */
function animation(state, prefix, dir) {
  const anims = path.join(src, state, 'animations');
  const folder = fs.readdirSync(anims).find((f) => f.startsWith(prefix));
  if (!folder) throw new Error(`No ${prefix}* animation in ${anims}`);
  const { direction, readView } = view(state, dir);
  const dirPath = path.join(anims, folder, direction);
  const frames = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => readView(path.join(dirPath, f)));
  const ref = rotation(state, dir);
  const { ox, oy } = rotationWindow(ref, frames[0]);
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

// The seated state's folder: a look made from another zombie's state names its own (2026-12-20).
const SIT_STATE = LOOK.sitState;
if (!SIT_STATE) throw new Error(`Look ${look} has no sitState: name its seated state's folder`);
fs.mkdirSync(out, { recursive: true });
for (const dir of Object.keys(DIRS)) {
  const idle = rotation(LOOK.idleState ?? 'Idle', dir);
  standing(`idle-${dir}-0`, { canvas: idle, ox: 0, oy: 0 }, 0);
  animation(LOOK.walkState, LOOK.walks[dir], dir)
    .slice(0, LOOK.walkFrames)
    .forEach((f, i) =>
      standing(`walk-${dir}-${i}`, f, LOOK.walkDx + (LOOK.walkNudge?.[dir]?.[i] ?? 0)),
    );
  // Seated: the rotation is the still `sit`; `eat` is the reach to the mouth, looped.
  const sit = rotation(SIT_STATE, dir);
  write(`sit-${dir}-0`, place(sit, 0, 0, 0, DROP, `sit-${dir}`));
  animation(SIT_STATE, LOOK.eats[dir], dir)
    .slice(0, LOOK.eatFrames)
    .forEach(({ canvas, ox, oy }, i) =>
      write(`eat-${dir}-${i}`, place(canvas, ox, oy, 0, DROP, `eat-${dir}-${i}`)),
    );
}
