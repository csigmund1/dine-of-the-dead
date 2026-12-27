// Usage: node art/tools/set-shapes.cjs
// Plain grey guides for the sets' own sinks, tables and chairs (docs/plans/furniture-sets.md), built
// as small solid models and seen from the game's exact 2:1 angle. Writes
// art/sprites/object-drafts/raw/guide-<piece>-<set>.png, 48×64, base centre on the anchor (24, 52).
// A model lists its parts: [tone, inside(x, y, z)]. x runs to the lower right of the screen (the
// front), y to the lower left, z up; a tile is about 24 units wide, one unit is one pixel up. The
// chair's back view is the same model, turned, so the two always match.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const box = (x0, x1, y0, y1, z0, z1) => (x, y, z) =>
  x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
const disc =
  (r, z0, z1, cx = 0, cy = 0) =>
  (x, y, z) =>
    z >= z0 && z <= z1 && Math.hypot(x - cx, y - cy) <= r;
const minus =
  (a, ...cuts) =>
  (x, y, z) =>
    a(x, y, z) && !cuts.some((cut) => cut(x, y, z));
const LIGHT = 1;
const MID = 0.8;
const DARK = 0.5;
/** A tap: a post, and an arch from it toward the front. */
const arch = (cx, z0, z1, reach, r) => (x, y, z) => {
  if (Math.hypot(x - cx, y) <= r && z >= z0 && z <= z1) return true;
  const ring = Math.hypot(x - cx - reach / 2, z - z1);
  return Math.abs(y) <= r && z >= z1 && Math.abs(ring - reach / 2) <= r;
};

const MODELS = {
  // A round table under a white cloth.
  'table-highclass': [
    [LIGHT, disc(12, 15.5, 18)],
    [
      LIGHT,
      (x, y, z) => {
        const fold = 0.7 * Math.cos(9 * Math.atan2(y, x)) * ((16 - z) / 12);
        const hem = 4 + 1.2 * Math.cos(9 * Math.atan2(y, x));
        return z >= hem && z <= 16 && Math.hypot(x, y) <= 11.6 + fold;
      },
    ],
    [DARK, disc(7, 0, 3)],
  ],
  // One folded slab: a thin top running down both sides to the floor.
  'table-midnight': [
    [MID, box(-11, 11, -11, 11, 16, 18)],
    [MID, box(-11, 11, 9, 11, 0, 16)],
    [MID, box(-11, 11, -11, -9, 0, 16)],
    [DARK, box(-1, 1, -9, 9, 5, 8)],
  ],
  // The diner classic: a round top with a ribbed metal edge, on one column.
  'table-retro': [
    [MID, disc(11.4, 17.2, 18)],
    [LIGHT, disc(12, 14.5, 17.2)],
    [LIGHT, disc(1.8, 2, 15)],
    [LIGHT, (x, y, z) => z >= 0 && Math.hypot(x, y) <= 7 - z * 1.8 && z <= 3],
  ],
  // Upholstered, with a tall arched back and short legs.
  'chair-highclass': [
    [LIGHT, box(-3.5, 6.5, -6, 6, 12.5, 17)],
    [MID, box(-6, 6, -6, 6, 8.5, 12.5)],
    [
      LIGHT,
      (x, y, z) =>
        x >= -6.5 && x <= -3.5 && z >= 8.5 && Math.abs(y) <= 6 && z <= 29 + Math.sqrt(36 - y * y),
    ],
    ...[
      [-5, -5],
      [-5, 5],
      [5.2, -5],
      [5.2, 5],
    ].map(([x, y]) => [DARK, box(x - 0.9, x + 0.9, y - 0.9, y + 0.9, 0, 8.5)]),
  ],
  // One bent board: back, seat, a slanting support and a foot.
  'chair-midnight': [
    [MID, box(-6.5, 6.5, -6, 6, 15, 17)],
    [MID, box(-6.5, -4.7, -6, 6, 17, 32)],
    [
      MID,
      (x, y, z) =>
        Math.abs(y) <= 6 && z >= 1 && z <= 15 && Math.abs(x - (-5.5 + (z / 15) * 11)) <= 1.2,
    ],
    [MID, box(-6.5, 6.5, -6, 6, 0, 1.6)],
  ],
  // A round padded seat on a column, with a low curved back.
  'chair-retro': [
    [MID, disc(6.8, 14.6, 17)],
    [LIGHT, disc(6.8, 12.8, 14.6)],
    [LIGHT, disc(1.4, 1.5, 13)],
    [LIGHT, disc(5.5, 0, 1.6)],
    [MID, (x, y, z) => x <= -1.5 && z >= 23 && z <= 31 && Math.abs(Math.hypot(x, y) - 6.4) <= 1.1],
    ...[-3.2, 3.2].map((y) => [LIGHT, box(-6.6, -5, y - 0.8, y + 0.8, 14, 24)]),
  ],
  // A farmhouse sink: a deep basin whose own front shows, and an arched tap with two handles.
  'sink-highclass': [
    [MID, minus(box(-11, 11, -11, 11, 0, 18), box(-4, 12, -8.5, 8.5, 8, 21))],
    [LIGHT, minus(box(-11.5, 11.5, -11.5, 11.5, 18, 20), box(-4, 13, -8.5, 8.5, 8, 21))],
    [LIGHT, minus(box(-4, 12.5, -8.5, 8.5, 8, 20.5), box(-2, 10.5, -6.5, 6.5, 11, 22))],
    [LIGHT, arch(-7.5, 20, 31, 8, 0.9)],
    [LIGHT, box(-8.3, -6.7, -4.5, 4.5, 22, 23.4)],
    [LIGHT, disc(1.1, 20, 25, -7.5, -4.5)],
    [LIGHT, disc(1.1, 20, 25, -7.5, 4.5)],
    [DARK, box(10.8, 11.6, -0.3, 0.3, 1, 7)],
  ],
  // A round bowl standing on a slab that hovers over a set-back cabinet, and a square tap.
  'sink-midnight': [
    [MID, box(-11, 11, -11, 11, 15, 18)],
    [DARK, box(-11, 8.5, -8.5, 8.5, 0, 15)],
    [
      LIGHT,
      (x, y, z) => {
        const r = Math.hypot(x - 1.5, y);
        return (
          z >= 18 &&
          z <= 23.5 &&
          r <= 5.8 + (z - 18) * 0.42 &&
          !(z > 19.5 && r <= 4.6 + (z - 18) * 0.42)
        );
      },
    ],
    [LIGHT, box(-9.6, -7.8, -0.9, 0.9, 18, 31)],
    [LIGHT, box(-9.6, -1, -0.9, 0.9, 29.4, 31)],
  ],
  // An enamel sink with a high splashback, two basins and thin metal legs.
  'sink-retro': [
    [
      LIGHT,
      minus(
        box(-11, 11, -11, 11, 10, 20),
        box(-6.5, 9, -9, -1, 13, 21),
        box(-6.5, 9, 1, 9, 13, 21),
      ),
    ],
    [LIGHT, box(-11, -9, -11, 11, 20, 31)],
    [DARK, box(-9, -2, -0.8, 0.8, 25, 26.6)],
    [DARK, box(-3.2, -1.8, -0.8, 0.8, 23, 26)],
    [DARK, disc(1.2, 25, 28, -8, -4)],
    [DARK, disc(1.2, 25, 28, -8, 4)],
    ...[
      [-9.5, 9.5],
      [9.5, -9.5],
      [9.5, 9.5],
    ].map(([x, y]) => [DARK, box(x - 1.1, x + 1.1, y - 1.1, y + 1.1, 0, 10)]),
  ],
};

const STEP = 0.1;
/** What the pixel sees: walk along the view line from the front until something is solid. */
function look(parts, sx, sy) {
  const across = (sx + 0.5 - 24) / 2;
  const down = sy + 0.5 - 52;
  for (let t = 45; t > -30; t -= STEP) {
    const [x, y, z] = [across + down + t, -across + down + t, t];
    if (z < 0) return undefined;
    const part = parts.findIndex(([, inside]) => inside(x, y, z));
    if (part < 0) continue;
    // Which way the surface faces: how much of the space around it is empty.
    const normal = [0, 0, 0];
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        for (let k = -2; k <= 2; k++) {
          const [a, b, c] = [i * 0.3, j * 0.3, k * 0.3];
          if (!parts[part][1](x + a, y + b, z + c)) {
            normal[0] += a;
            normal[1] += b;
            normal[2] += c;
          }
        }
    const length = Math.hypot(...normal) || 1;
    const [nx, ny, nz] = normal.map((n) => n / length);
    // Lit from the top left: tops brightest, then the left sides, then the right.
    const lit = Math.max(0.3, 0.52 + 0.38 * Math.max(0, nz) + 0.2 * ny - 0.02 * nx);
    return { part, depth: t, shade: Math.min(1, lit) * parts[part][0] };
  }
  return undefined;
}

function draw(parts) {
  const seen = Array.from({ length: 64 }, (_, y) =>
    Array.from({ length: 48 }, (_, x) => look(parts, x, y)),
  );
  const png = new PNG({ width: 48, height: 64 });
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 48; x++) {
      const at = seen[y][x];
      if (!at) continue;
      const around = [seen[y][x - 1], seen[y][x + 1], seen[y - 1]?.[x], seen[y + 1]?.[x]];
      const edge = around.some((n) => !n);
      const behind = around.some((n) => n && n.depth - at.depth > 2.5);
      const v = edge ? 10 : behind ? 45 : Math.round((at.shade * 225) / 12) * 12;
      png.data.set([v, v, v, 255], (y * 48 + x) * 4);
    }
  return PNG.sync.write(png);
}

const turned = (parts) => parts.map(([tone, inside]) => [tone, (x, y, z) => inside(-y, x, z)]);
const RAW = 'art/sprites/object-drafts/raw';
for (const [name, parts] of Object.entries(MODELS)) {
  fs.writeFileSync(`${RAW}/guide-${name}.png`, draw(parts));
  if (name.startsWith('chair-'))
    fs.writeFileSync(
      `${RAW}/guide-${name.replace('chair-', 'chair-back-')}.png`,
      draw(turned(parts)),
    );
}
