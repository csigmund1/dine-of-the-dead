/* eslint-disable -- a drawing reference that runs in the browser review page, never in the game */
// The approved HUD shelf (user, 2026-12-21), as a drawing reference for production code: shelves, books, tags,
// lettering, contact shadows, button states and layout. It is plain browser script, not a module, and the game does
// not load it. Expects the globals S (state), jarDraw and #jar that the review page provides. See README.md.
// Shared drawing helpers and the pixel font. HUD units: 1 unit = 2 screen px.
const F = {
  C: '01110 10001 10000 10000 10000 10001 01110',
  S: '01111 10000 10000 01110 00001 00001 11110',
  B: '11110 10001 10001 11110 10001 10001 11110',
  R: '11110 10001 10001 11110 10100 10010 10001',
  M: '10001 11011 10101 10101 10001 10001 10001',
  L: '1000 1000 1000 1000 1000 1000 1111',
  o: '0 0 0110 1001 1001 1001 0110',
  k: '1000 1000 1001 1010 1100 1010 1001',
  h: '1000 1000 1110 1001 1001 1001 1001',
  p: '0 0 1110 1001 1001 1001 1110 1000 1000',
  r: '0 0 101 110 100 100 100',
  a: '0 0 0110 0001 0111 1001 0111',
  i: '1 0 1 1 1 1 1',
  n: '0 0 1110 1001 1001 1001 1001',
  s: '0 0 0111 1000 0110 0001 1110',
  g: '0 0 0111 1001 1001 1001 0111 0001 0110',
  t: '010 010 111 010 010 010 011',
  u: '0 0 1001 1001 1001 1001 0111',
  0: '0110 1001 1001 1001 1001 1001 0110',
  1: '010 110 010 010 010 010 111',
  2: '0110 1001 0001 0010 0100 1000 1111',
  3: '1110 0001 0001 0110 0001 0001 1110',
  4: '0010 0110 1010 1010 1111 0010 0010',
  5: '1111 1000 1110 0001 0001 1001 0110',
  6: '0110 1000 1000 1110 1001 1001 0110',
  7: '1111 0001 0010 0010 0100 0100 0100',
  8: '0110 1001 1001 0110 1001 1001 0110',
  9: '0110 1001 1001 0111 0001 0001 0110',
  ':': '0 0 1 0 0 1 0',
  ',': '00 00 00 00 00 01 01 10',
  '.': '0 0 0 0 0 0 1',
};
const glyph = {};
for (const [c, s] of Object.entries(F)) {
  const r = s.split(' ');
  glyph[c] = { rows: r, w: Math.max(...r.map((x) => x.length)) };
}
const textW = (s, bold) =>
  [...s].reduce((n, c) => n + (c === ' ' ? 3 : glyph[c].w + 1 + (bold ? 1 : 0)), -1);
let g;
const box = (x, y, w, h, c) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
function text(s, x, y, c, { bold = false, outline = null, center = false } = {}) {
  if (center) x = Math.round(x - textW(s, bold) / 2);
  const pts = [];
  for (const ch of s) {
    if (ch === ' ') {
      x += 3;
      continue;
    }
    glyph[ch].rows.forEach((r, j) =>
      [...r].forEach((b, i) => {
        if (b === '1' && r.length > 0) {
          pts.push([x + i, y + j]);
          if (bold) pts.push([x + i + 1, y + j]);
        }
      }),
    );
    x += glyph[ch].w + 1 + (bold ? 1 : 0);
  }
  if (outline) {
    for (const [a, b] of pts) box(a - 1, b - 1, 3, 4, outline);
  }
  for (const [a, b] of pts) box(a, b, 1, 1, c);
}
// A filled shape with hand-stepped corners: `cut` lists how far each of the first rows is inset.
function slab(x, y, w, h, c, cut = [2, 1]) {
  for (let j = 0; j < h; j++) {
    const k = cut[Math.min(j, h - 1 - j)] || 0;
    box(x + k, y + j, w - 2 * k, 1, c);
  }
}

const GR = ['#0e0b14', '#1d1b1f', '#3a3632', '#41454d', '#595347', '#667077', '#888373'];
const L3 = (r, gg, b) => 0.3 * r + 0.59 * gg + 0.11 * b;

const INK = '#0e0b14',
  PAPER = '#e8e4d7',
  PAPER2 = '#d3c1ad',
  PLUM = '#2a1f33';
const FOCUS = '#fde3a0';
function ring(r) {
  const { x, y, w, h } = r;
  box(x + 1, y - 2, w - 2, 1, FOCUS);
  box(x + 1, y + h + 1, w - 2, 1, FOCUS);
  box(x - 2, y + 1, 1, h - 2, FOCUS);
  box(x + w + 1, y + 1, 1, h - 2, FOCUS);
  for (const [a, b] of [
    [x - 1, y - 1],
    [x + w, y - 1],
    [x - 1, y + h],
    [x + w, y + h],
  ])
    box(a, b, 1, 1, FOCUS);
}

const DESIGNS = [];
// Draft icons at the jar's fidelity. RULES (taken from the approved jar):
//  1 art px = 2 screen px, never scaled. Closed 1 px #0e0b14 outline. Inner lines use a dark tone of the same colour.
//  Straight-on view with the camera slightly raised, like the jar: tops show (about 1 px for every 4 px of depth),
//  sides never do. Light from the upper left. Four tones per material at most: light, base, shade, dark.
//  One small highlight and one or two marks of wear. Palette colours only; no dithering, blur or see-through pixels.
const A = {}; // name → { c (canvas), w, h, gray, lit }
function art(name, w, h, paintFn) {
  const px = new Map(),
    key = (x, y) => y * 1000 + x,
    p = (x, y, ww, hh, c) => {
      for (let j = y; j < y + hh; j++)
        for (let i = x; i < x + ww; i++)
          if (i >= 0 && j >= 0 && i < w && j < h) c ? px.set(key(i, j), c) : px.delete(key(i, j));
    };
  paintFn(p, (x, y) => px.get(key(x, y)));
  const bake = (map, edge) => {
    const c = document.createElement('canvas');
    c.width = w + 2;
    c.height = h + 2;
    const q = c.getContext('2d');
    q.fillStyle = edge;
    for (const k of px.keys()) {
      const x = k % 1000,
        y = (k - x) / 1000;
      q.fillRect(x, y + 1, 3, 1);
      q.fillRect(x + 1, y, 1, 3);
    }
    for (const [k, v] of px) {
      const x = k % 1000,
        y = (k - x) / 1000;
      q.fillStyle = map(v);
      q.fillRect(x + 1, y + 1, 1, 1);
    }
    return c;
  };
  const gr = (v) => {
    const n = parseInt(v.slice(1), 16),
      t = L3(n >> 16, (n >> 8) & 255, n & 255) * 0.62;
    return GR.reduce((a, b) => {
      const f = (u) => {
        const m = parseInt(u.slice(1), 16);
        return Math.abs(L3(m >> 16, (m >> 8) & 255, m & 255) - t);
      };
      return f(b) < f(a) ? b : a;
    });
  };
  A[name] = { w, h, n: bake((v) => v, INK), gray: bake(gr, INK), lit: bake((v) => v, PAPER) };
}
const put = (name, x, y, o = {}) =>
  g.drawImage(
    o.off ? A[name].gray : o.hover ? A[name].lit : A[name].n,
    Math.round(x) - 1,
    Math.round(y) - 1,
  );

// Spines: [name, width, height, [light, base, shade, dark, title]], in the order the books are sold.
const SPINES = [
  ['grill', 8, 33, ['#8b9ab1', '#4f7f7a', '#35552f', '#1f3324', '#d3c1ad']],
  ['morning', 7, 29, ['#de7d53', '#b55c32', '#945124', '#5a2412', '#5c1420']],
  ['sweets', 6, 31, ['#e8e4d7', '#eb9cb4', '#9a6a9e', '#6b4473', '#9e2834']],
  ['butcher', 8, 32, ['#d8504a', '#9e2834', '#5c1420', '#3b2418', '#fde3a0']],
  ['witch', 7, 28, ['#9a6a9e', '#6b4473', '#47304f', '#2a1f33', '#8aaa4a']],
  ['noodle', 6, 31, ['#779abd', '#455f87', '#373e5d', '#191c37', '#fde3a0']],
  ['secret', 6, 34, ['#595347', '#3a3632', '#1d1b1f', '#1d1b1f', '#8aaa4a']],
];
// Filled ellipse, one span per row.
const oval = (p, cx, cy, rx, ry, c) => {
  for (let y = -ry; y <= ry; y++) {
    const r = Math.round(rx * Math.sqrt(1 - (y * y) / ((ry + 0.4) * (ry + 0.4))));
    p(Math.round(cx - r), cy + y, 2 * r, 1, c);
  }
};
function makeArt() {
  SPINES.forEach(([, w, h, [hi, b, lo, dk, ti]], n) =>
    art('b' + n, w, h + 4, (p) => {
      p(0, 1, w, 3, lo);
      p(1, 1, w - 2, 3, '#d3c1ad');
      p(1, 1, w - 2, 1, '#888373');
      p(1, 3, w - 2, 1, '#a7a5a3'); // page block seen from above
      const y0 = 4;
      p(0, y0, w, h, b);
      p(0, y0, w, 1, hi);
      p(0, y0 + 1, 1, h - 2, hi);
      p(w - 2, y0 + 1, 1, h - 1, lo);
      p(w - 1, y0 + 1, 1, h - 1, dk);
      p(0, y0 + h - 1, w, 1, dk);
      for (const y of [y0 + 4, y0 + h - 7]) {
        p(0, y, w - 1, 1, hi);
        p(0, y + 1, w, 1, dk);
      }
      const m = Math.floor((w - 3) / 2);
      if (n < 6)
        [
          [9, 3],
          [13, 2],
          [16, 4],
        ].forEach(([y, l], i) => p(m + (i === 1 && w > 6 ? 1 : 0), y0 + y, w > 6 ? 2 : 1, l, ti));
      if (n === 0) {
        p(0, h, 1, 2, dk);
        p(2, y0 + 1, 2, 1, dk);
      }
      if (n === 3) p(1, y0 + 1, 1, 2, '#d3c1ad');
      if (n === 4) {
        p(2, y0, 1, 3, '#8aaa4a');
        p(3, y0, 1, 1, '#8aaa4a');
      }
      if (n === 6) {
        p(1, y0 + 11, 4, 5, '#8aaa4a');
        p(1, y0 + 11, 1, 1, b);
        p(4, y0 + 11, 1, 1, b);
        p(1, y0 + 15, 1, 1, b);
        p(4, y0 + 15, 1, 1, b);
        p(2, y0 + 12, 1, 3, '#1f3324');
        p(2, y0 + 20, 2, 2, '#d3c1ad');
      }
    }),
  );
  // A plain iron bookend keeps a short row standing.
  art('bookend', 9, 20, (p) => {
    p(0, 3, 3, 17, '#4c545d');
    p(0, 0, 3, 3, '#8b9ab1');
    p(0, 3, 1, 17, '#6c7992');
    p(2, 4, 1, 14, '#272f3b');
    p(3, 15, 6, 4, '#6c7992');
    p(3, 15, 6, 1, '#8b9ab1');
    p(3, 19, 6, 1, '#272f3b');
    p(6, 17, 1, 1, '#a2401c');
  });
  // Two loose coins beside the approved stack, in its own colours.
  art('coinflat', 13, 6, (p) => {
    oval(p, 6.5, 3, 6, 2, '#945124');
    oval(p, 6.5, 2, 6, 2, '#f5a947');
    p(3, 1, 5, 1, '#f0cf4e');
    p(3, 0, 6, 1, '#fde3a0');
  });
}
// Finished PixelLab sprites on the shelf.
const hexAt = (d, i) =>
  '#' + ((1 << 24) | (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).slice(1);
const lumOf = (v) => {
  const n = parseInt(v.slice(1), 16);
  return L3(n >> 16, (n >> 8) & 255, n & 255);
};
function grid(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const q = c.getContext('2d');
  q.drawImage(img, 0, 0);
  const d = q.getImageData(0, 0, c.width, c.height).data,
    rows = [];
  for (let y = 0; y < c.height; y++) {
    rows.push([]);
    for (let x = 0; x < c.width; x++) {
      const i = 4 * (y * c.width + x);
      rows[y].push(d[i + 3] ? hexAt(d, i) : null);
    }
  }
  return trim(rows);
}
function trim(m) {
  const ys = m.map((r) => r.some(Boolean)),
    a = ys.indexOf(true),
    b = ys.lastIndexOf(true);
  let l = 999,
    r = 0;
  m.forEach((row) =>
    row.forEach((v, x) => {
      if (v) {
        l = Math.min(l, x);
        r = Math.max(r, x);
      }
    }),
  );
  return m.slice(a, b + 1).map((row) => row.slice(l, r + 1));
}
function sprite(name, m, outline) {
  // outline: add a fresh 1 px one
  const at = (x, y) => m[y]?.[x],
    w = m[0].length,
    h = m.length,
    bake = (map, ring) => {
      const c = document.createElement('canvas');
      c.width = w + 2;
      c.height = h + 2;
      const q = c.getContext('2d');
      if (ring) {
        q.fillStyle = ring;
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++)
            if (at(x, y)) {
              q.fillRect(x, y + 1, 3, 1);
              q.fillRect(x + 1, y, 1, 3);
            }
      }
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (at(x, y)) {
            q.fillStyle = map(at(x, y));
            q.fillRect(x + 1, y + 1, 1, 1);
          }
      return c;
    };
  const gr = (v) =>
    GR.reduce((a, b) =>
      Math.abs(lumOf(b) - lumOf(v) * 0.62) < Math.abs(lumOf(a) - lumOf(v) * 0.62) ? b : a,
    );
  A[name] = {
    w,
    h,
    n: bake((v) => v, outline ? INK : null),
    gray: bake(gr, outline ? INK : null),
    lit: bake((v) => v, PAPER),
  };
}
const PICK = { brains: 'brain', bell: 'bell', shop: 'bag', edit: 'sign' };
// Loads a finished sprite: its own outline comes off and the same 1 px one goes back on, so hover can recolour it.
function makeCands(I) {
  for (const n of ['brain', 'bell', 'bag', 'sign', 'signOn']) {
    const m = grid(I['s_' + n]),
      clear = (x, y) => !m[y]?.[x];
    const inner = m.map((r, y) =>
      r.map((v, x) =>
        v === INK && (clear(x - 1, y) || clear(x + 1, y) || clear(x, y - 1) || clear(x, y + 1))
          ? null
          : v,
      ),
    );
    sprite('final-' + n, trim(inner), true);
  }
  for (const a of Object.values(A)) a.feet = feet(a.n);
}
function chosen(k) {
  return 'final-' + (k === 'edit' && S.edit ? 'signOn' : PICK[k]);
}
// The lowest pixel in every column that is close to the ground: what the object really touches the shelf with.
function feet(canvas) {
  const w = canvas.width,
    h = canvas.height,
    d = canvas.getContext('2d').getImageData(0, 0, w, h).data,
    low = [];
  let floor = 0;
  for (let x = 0; x < w; x++) {
    let y = h - 1;
    while (y >= 0 && !d[4 * (y * w + x) + 3]) y--;
    low.push(y);
    floor = Math.max(floor, y);
  }
  return { floor, cols: low.map((y, x) => [x, y]).filter(([, y]) => y >= floor - 5) };
}
// Wooden shelves seen from slightly above. The front board starts at y; its top runs back 6 px.
const WOOD = {
  back: '#5e3a22',
  top: '#8a5a32',
  grain: '#5e3a22',
  lip: '#b98550',
  face: '#5e3a22',
  vein: '#3b2418',
  shadow: '#3b2418',
};
const TOP = 8,
  FACE = 5,
  FEET = 2; // every object's lowest pixel lands 2 px back from the front edge, on the shelf top
function board(x, w, y, freeLeft) {
  box(x - 1, y - TOP - 1, w + 2, TOP + FACE + 2, INK);
  box(x, y - TOP, w, TOP, WOOD.top);
  box(x, y - TOP, w, 1, WOOD.back);
  for (const [dx, dy, l] of [
    [4, 2, 11],
    [21, 4, 7],
    [37, 2, 5],
    [52, 3, 14],
    [79, 2, 8],
    [94, 4, 12],
    [118, 2, 6],
  ])
    if (dx + l < w) box(x + dx, y - TOP + dy, l, 1, WOOD.grain);
  box(x, y, w, FACE, WOOD.face);
  box(x, y, w, 1, WOOD.lip);
  box(x, y + FACE - 1, w, 1, WOOD.vein);
  for (const [dx, l] of [
    [7, 9],
    [30, 5],
    [47, 11],
    [73, 6],
    [101, 10],
  ])
    if (dx + l < w) box(x + dx, y + 2, l, 1, WOOD.vein);
  const e = freeLeft ? x : x + w - 1;
  box(e, y - TOP, 1, 1, INK);
  box(e, y + FACE - 1, 1, 1, INK);
  box(freeLeft ? x + 2 : x + w - 4, y + 1, 2, 1, '#de7d53');
}
// Contact shadow: follows the object's own bottom edge, one pixel below it and two to its right.
function ground(f, left, y) {
  const top = y - FEET - f.floor;
  for (const [x, b] of f.cols) {
    const j = Math.min(y - 1, top + b + 1);
    box(left + x, j, 3, 1, WOOD.shadow);
    if (top + b < y - FEET) box(left + x + 1, j - 1, 2, 1, WOOD.shadow);
  }
}
const place = (name, left, y, o) => {
  put(name, left, y - FEET - A[name].h + (o.press ? 1 : 0) - (o.lift ?? (o.hover ? 1 : 0)), o);
};
const settle = (name, left, y) => ground(A[name].feet, Math.round(left) - 1, y);
const bracket = (x, y) => {
  box(x, y + FACE + 1, 5, 5, INK);
  box(x + 1, y + FACE, 3, 5, '#4c545d');
  box(x + 1, y + FACE, 1, 5, '#6c7992');
};
function tag(cx, y, s, o, bold) {
  const w = textW(s, bold) + 8,
    x = Math.round(cx - w / 2);
  slab(x - 1, y, w + 2, 13, INK, [1]);
  box(x, y + 1, w, 11, o.off ? '#888373' : o.press ? PAPER2 : PAPER);
  box(x, y + 11, w, 1, o.off ? '#667077' : PAPER2);
  box(x, y + 1, 1, 2, '#a7a5a3');
  box(x + w - 2, y + 11, 2, 1, INK);
  text(s, x + 4, y + 2, o.off ? '#3a3632' : PLUM, { bold });
}
// Heights above the screen bottom of each front board: low, brain, coins.
const LOW = 14;
// Positions follow the chosen sprites, so nothing is ever stretched to fit.
function rects(beside) {
  return (W, H) => {
    const MID = beside ? 76 : 69;
    const b = A[chosen('brains')],
      g1 = A[chosen('shop')],
      e = A[chosen('edit')],
      d = A[chosen('bell')],
      M = Math.max(62, b.w + 10),
      bz = Math.max(50, b.w + 4),
      sz = Math.max(34, g1.w + 4),
      ez = e.w + 4,
      dz = d.w + 6,
      cx = W - Math.round(M / 2) - 1,
      HIGH = MID + b.h + 19,
      sx = W - M - 3 - sz;
    return {
      M,
      MID,
      HIGH,
      low: W - (sx - 3 - ez) + 5,
      cook: { x: W - 61, y: H - 53, w: 57, h: 51 },
      shop: { x: sx, y: H - 18 - g1.h, w: sz, h: g1.h + 16 },
      edit: { x: sx - 3 - ez, y: H - 18 - e.h, w: ez, h: e.h + 5 },
      brains: { x: Math.round(cx - bz / 2), y: H - MID - b.h - 5, w: bz, h: b.h + 16 },
      bell: { x: 90, y: H - 18 - d.h, w: dz, h: d.h + 16 },
      coin: beside ? { x: W - M - 21, y: H - MID } : { x: cx, y: H - HIGH },
      jar: { x: -1, y: H - LOW - FEET - jarFeet().floor },
    };
  };
}
function drawShelf(beside) {
  return function (r, st, S, W, H) {
    const lo = H - LOW,
      mid = H - r.MID,
      o = st('cook');
    board(W - r.low, r.low + 4, lo, true);
    board(-4, r.bell.x + r.bell.w + 11, lo, false);
    ground(jarFeet(), r.jar.x, lo);
    const mx = W - r.M - (beside ? 46 : 0);
    board(mx, W - mx + 4, mid, true);
    bracket(mx + 8, mid);
    bracket(W - 9, mid);
    if (!beside) {
      board(mx, r.M + 4, H - r.HIGH, true);
      bracket(mx + 8, H - r.HIGH);
      bracket(W - 9, H - r.HIGH);
    }
    // Books: one spine per book owned.
    const n = +S.books,
      zone = r.cook,
      t = SPINES.slice(0, n).reduce((a, b) => a + b[1] + 1, -1) + (n < 5 ? 10 : 0),
      pull = o.hover ? Math.min(3, n - 1) : -1;
    let x = Math.round(zone.x + (zone.w - t) / 2);
    const row = SPINES.slice(0, n).map((q, i) => {
      const at = x;
      x += q[1] + 1;
      return ['b' + i, at, i === pull];
    });
    if (n < 5) row.push(['bookend', x, false]);
    for (const [q, at] of row) settle(q, at, lo);
    for (const [q, at, up] of row)
      place(q, at, lo, {
        off: o.off,
        press: o.press && q !== 'bookend',
        hover: up,
        lift: up ? 4 : 0,
      });
    tag(zone.x + zone.w / 2, lo, 'Cook', o, true);
    const item = (k, a, y, label) => {
      const q = st(k),
        cx = r[k].x + r[k].w / 2;
      const left = Math.round(cx - A[a].w / 2);
      settle(a, left, y);
      place(a, left, y, q);
      if (label) tag(cx, y, label, q);
    };
    item('shop', chosen('shop'), lo, 'Shop');
    item('edit', chosen('edit'), lo);
    item('brains', chosen('brains'), mid, S.points ? '3 pts' : 'Brains');
    if (S.bell !== 'hidden') item('bell', chosen('bell'), lo, S.bell === 'cool' ? '4:12' : 'Ring');
  };
}
let coinFeet, jarF;
const jarFeet = () => (jarF ??= (jarDraw(0.5, 0, 10), feet($('#jar'))));
// Coins are display only: the approved stack stands on a shelf and its number is painted on, never on a paper tag.
function drawCoins(c, img) {
  const y = c.y;
  if (!coinFeet) {
    const k = document.createElement('canvas');
    k.width = 21;
    k.height = 20;
    k.getContext('2d').drawImage(img, 1, 2, 21, 20, 0, 0, 21, 20);
    coinFeet = feet(k);
  }
  ground(coinFeet, c.x - 14, y);
  g.drawImage(img, 1, 2, 21, 20, c.x - 14, y - FEET - coinFeet.floor, 21, 20);
  settle('coinflat', c.x + 9, y);
  place('coinflat', c.x + 9, y, {});
  text(S.coins, c.x, y + 2, '#fde3a0', { center: true, bold: true, outline: INK });
}
DESIGNS.length = 0;
DESIGNS.push(
  { id: '1', name: 'Shelf', rects: rects(false), draw: drawShelf(false) },
  { id: '2', name: 'Phone', rects: rects(true), draw: drawShelf(true) },
);
