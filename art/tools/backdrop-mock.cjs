// Usage: node art/tools/backdrop-mock.cjs [out.png] [scale]
// A still mock-up of the backdrop round the starting 6×6 floor, for review only (not game code).
// Frozen: the user approved it on 2026-12-14 and the game now draws this scene itself. The live
// placing rules are src/game/backdrop.ts and src/game/graveyard.ts; change those, not this.
// It uses the game's projection (iso.ts: tile centre x = (col - row) * 24, y = (col + row) * 12)
// and the drafts from backdrop-fix.cjs. The diner's back-left wall is a shopfront on a street
// that runs from the screen's NE corner to its SW corner: the near sidewalk (col -1, the door
// (0, 5) opens onto it), two road lanes (cols -2, -3), the far sidewalk (col -4), and the
// graveyard beyond (cols ≤ -5). Zombies walk in along the near sidewalk from both ends.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const [out = 'art/review/backdrop-mock.png', scaleS = '2'] = process.argv.slice(2);
const SCALE = Number(scaleS);
const D = 'art/sprites/object-drafts/backdrop/';
const read = (f) => PNG.sync.read(fs.readFileSync(f));
const hex = (h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const W = 900,
  H = 540;
const OX = W / 2 + 40,
  OY = H / 2 - 70; // where world (0, 0), tile (0, 0)'s centre, lands
const canvas = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i++) canvas.data.set([0x0e, 0x0b, 0x14, 255], i * 4);

const centre = (col, row) => ({ x: OX + (col - row) * 24, y: OY + (col + row) * 12 });
function blit(img, left, top, flip = false) {
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + (flip ? img.width - 1 - x : x)) * 4;
      if (img.data[i + 3] < 128) continue;
      const cx = left + x,
        cy = top + y;
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue;
      canvas.data.set([img.data[i], img.data[i + 1], img.data[i + 2], 255], (cy * W + cx) * 4);
    }
}
/** The game's placeholder floor diamond (placeholderArt.ts makeDiamond): fill plus edge. */
function diamond(fill, edge) {
  const img = new PNG({ width: 48, height: 24 });
  for (let y = 0; y < 24; y++) {
    const step = y < 12 ? y : 23 - y;
    const a = 24 - (step + 1) * 2,
      b = 24 + (step + 1) * 2;
    for (let x = a; x < b; x++)
      img.data.set(
        [...(x < a + 2 || x >= b - 2 || y === 0 || y === 23 ? edge : fill), 255],
        (y * 48 + x) * 4,
      );
  }
  return img;
}

const art = Object.fromEntries(
  [
    'sidewalk-near',
    'sidewalk-far',
    'road',
    'road-centre',
    'wall-right',
    'wall-right-mid',
    'wall-store-corner',
    'wall-store',
    'wall-door',
    'street-lamp',
    'cemetery-gate',
    'fence',
    'ground-dirt',
  ].map((n) => [n, read(`${D}${n}.png`)]),
);
const floorA = diamond(hex('#3a2f45'), hex('#2a2133')),
  floorB = diamond(hex('#433650'), hex('#2a2133'));
const doorMat = diamond(hex('#5a2e2a'), hex('#3a1c1a'));
const DOOR = { col: 0, row: 5 };
const onFloor = (c, r) => c >= 0 && r >= 0 && c < 6 && r < 6;
const STREET = { '-1': 'sidewalk-near', '-2': 'road-centre', '-3': 'road', '-4': 'sidewalk-far' };
// PixelLab create_tiles_pro grass (grass-pro-1..16): 5–8 sparse tufts and 13–16 dead blades on one
// flat base make most of the ground; 9–12 (dark patches) and 1–4 (tall clumps) come in now and then.
const PRO = Array.from({ length: 16 }, (_, i) => read(`${D}grass-pro-${i + 1}.png`));
function proGrass(c, r) {
  const h = ((c * 73856093) ^ (r * 19349663)) >>> 0,
    roll = h % 100,
    pick = (h >>> 8) % 4;
  return PRO[(roll < 8 ? 0 : roll < 18 ? 8 : roll < 59 ? 4 : 12) + pick];
}

const GATE_ROW = 5; // the cemetery gate faces the door across the road; a dirt path leads in
const R = 24; // tiles drawn: -R..R each way, clipped to the canvas
for (let r = -R; r <= R; r++)
  for (let c = -R; c <= R; c++) {
    const { x, y } = centre(c, r);
    if (x < -48 || x > W + 48 || y < -24 || y > H + 24) continue;
    const img =
      c === DOOR.col && r === DOOR.row
        ? doorMat
        : onFloor(c, r)
          ? (c + r) % 2
            ? floorB
            : floorA
          : STREET[c]
            ? art[STREET[c]]
            : r === GATE_ROW && c <= -5
              ? art['ground-dirt']
              : proGrass(c, r);
    blit(img, x - 24, y - 12);
  }

// Things that stand up, drawn back to front by depth (col + row).
const things = [];
const add = (depth, draw) => things.push({ depth, draw });
for (let r = 0; r < 6; r++) {
  const img = art[r === DOOR.row ? 'wall-door' : r === 0 ? 'wall-store-corner' : 'wall-store'];
  add(r - 0.5, () => {
    const { x, y } = centre(0, r);
    blit(img, x - 28, y - 77);
  });
}
for (let c = 0; c < 6; c++) {
  const img = art[c === 0 ? 'wall-right' : 'wall-right-mid'];
  add(c - 0.5, () => {
    const { x, y } = centre(c, 0);
    blit(img, x - 4, y - 77);
  });
}
// The graveyard fence on the far sidewalk's back edge (col -4's upper-left edge), the gate in it.
for (let r = -R; r <= R; r++) {
  if (Math.abs(r - GATE_ROW) <= 1) continue;
  add(r - 4.5, () => {
    const { x, y } = centre(-4, r);
    blit(art.fence, x - 24, y - 38);
  });
}
add(GATE_ROW - 4.5, () => {
  const { x, y } = centre(-4, GATE_ROW);
  blit(art['cemetery-gate'], x - 44, y - 76);
});
const prop = (name, c, r, ax, ay) =>
  add(c + r + 0.05, () => {
    const { x, y } = centre(c, r);
    blit(art[name], x - ax, y - ay);
  });
// Lone dead trees: [file, foot x, foot y] (the foot is the trunk's base centre), some mirrored.
const TREES = [
  [2, 27, 79],
  [3, 32, 76],
  [4, 31, 73],
].map(([n, fx, fy]) => ({ img: read(`${D}dead-tree-${n}.png`), fx, fy }));
const TREE_SPOTS = [
  [-7, 1],
  [-10, 8],
  [-8, -4],
  [8, 2],
  [3, 10],
  [10, 7],
];
TREE_SPOTS.forEach(([c, r], i) => {
  const t = TREES[i % TREES.length],
    flip = i % 2 === 1;
  add(c + r + 0.05, () => {
    const { x, y } = centre(c, r);
    blit(t.img, x - (flip ? t.img.width - 1 - t.fx : t.fx), y - t.fy, flip);
  });
});
[
  [-4, -6],
  [-4, 1],
  [-4, 9],
].forEach(([c, r]) => prop('street-lamp', c, r, 16, 66));
// The rotated headstones: three stones × four facings (SE and NW are the SW and NE mirrors).
const STONE = ['a', 'b', 'c'].flatMap((k) =>
  ['sw', 'se', 'ne', 'nw'].map((d) => read(`${D}headstone-${k}-${d}.png`)),
);
// Graves round a loose grid (a spot every 3rd column from -6 and every 3rd tile, each column
// shifted one tile from the last), with the rows only just showing: a grave sometimes moves one
// tile off its row (1 in 2) or along it (1 in 2), and up to 8 px sideways and 3 px up or down.
// About one spot in six is left empty, and none lands on the path, next to a tree, or on or
// beside another grave.
const graves = [];
for (let c = -6, k = 0; c >= -22; c -= 3, k++)
  for (let r = -R + (k % 3); r <= R; r += 3) {
    const h = ((c * 92821) ^ (r * 68917)) >>> 0;
    if (h % 6 === 0) continue;
    // Off its row half the time (1 in 2), along it half the time (1 in 2).
    const off = (bits, n) => (bits % n === 0 ? ((bits >>> 4) % 2) * 2 - 1 : 0);
    const gc = Math.min(-6, c + off(h >>> 6, 2)),
      gr = r + off(h >>> 12, 2);
    const near = ([tc, tr]) => Math.abs(tc - gc) <= 1 && Math.abs(tr - gr) <= 1;
    const touching = (g) => Math.abs(g.c - gc) + Math.abs(g.r - gr) <= 1;
    if (gr === GATE_ROW || TREE_SPOTS.some(near) || graves.some(touching)) continue;
    graves.push({ c: gc, r: gr, h });
  }
graves.forEach(({ c, r, h }) => {
  const dx = (h % 17) - 8,
    dy = ((h >>> 3) % 7) - 3;
  add(c + r, () => {
    const { x, y } = centre(c, r);
    blit(STONE[(h >>> 4) % STONE.length], x - 25 + dx, y - 40 + dy);
  });
});
const sprite = (f, c, r, ay, flip = false) =>
  add(c + r + 0.1, () => {
    const img = read(f);
    const { x, y } = centre(c, r);
    blit(img, x - img.width / 2, y - ay, flip);
  });
sprite('art/final/stove/stove-se-0.png', 2, 0, 52);
sprite('art/final/counter/counter-se-0.png', 4, 0, 52);
sprite('art/final/sink/sink-se-0.png', 5, 2, 52);
sprite('art/final/table/table-se-0.png', 2, 3, 52);
sprite('art/final/chair/chair-se-0.png', 2, 2, 52);
// Customers on the near sidewalk: from the NE end walking SW (the SE walk mirrored), one passing
// the window, and one from the SW end walking NE.
sprite('art/final/zombie/walk-se-2.png', -1, -5, 50, true);
sprite('art/final/zombie-blonde/walk-se-4.png', -1, 2, 50, true);
sprite('art/final/zombie-cop/walk-ne-3.png', -1, 9, 50);
sprite('art/final/zombie/idle-se-0.png', 1, 5, 50);
things.sort((a, b) => a.depth - b.depth).forEach((t) => t.draw());

const big = new PNG({ width: W * SCALE, height: H * SCALE });
for (let y = 0; y < big.height; y++)
  for (let x = 0; x < big.width; x++) {
    const i = (Math.floor(y / SCALE) * W + Math.floor(x / SCALE)) * 4;
    big.data.set(canvas.data.subarray(i, i + 4), (y * big.width + x) * 4);
  }
fs.writeFileSync(out, PNG.sync.write(big));
console.log(`${out}: ${big.width}×${big.height}`);
