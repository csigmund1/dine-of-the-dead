// Usage: node art/tools/contact-sheet.cjs out.png scale x0 y0 w h frame.png... [/ frame.png...]
// Crops each frame to (x0, y0, w, h), enlarges it by `scale` with a pixel grid (bright line every
// 4 px), and lays the frames side by side. A lone `/` starts a new row (e.g. SE on one row, NE on
// the next), so one image shows a whole animation. With --iso-guides, each cell also gets 2:1
// guide lines (the floor's angle) through its frame's highest point (red) and lowest point (cyan):
// a furniture box that matches the floor has its edges along them.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const argv = process.argv.slice(2);
const guides = argv.includes('--iso-guides');
const [out, scaleS, x0S, y0S, wS, hS, ...args] = argv.filter((a) => a !== '--iso-guides');
const [S, X0, Y0, W, H] = [scaleS, x0S, y0S, wS, hS].map(Number);
const rows = [[]];
for (const a of args)
  a === '/' ? rows.push([]) : rows.at(-1).push(PNG.sync.read(fs.readFileSync(a)));
const gap = 6;
const cols = Math.max(...rows.map((r) => r.length));
const sheet = new PNG({ width: cols * (W * S + gap), height: rows.length * (H * S + gap) });
for (let i = 0; i < sheet.data.length; i += 4) sheet.data.set([40, 36, 48, 255], i);
rows.forEach((frames, row) =>
  frames.forEach((p, n) => {
    const ox = n * (W * S + gap);
    const oy = row * (H * S + gap);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const si = ((Y0 + y) * p.width + (X0 + x)) * 4;
        const a = p.data[si + 3];
        const checker = (x + y) % 2 ? [70, 64, 80] : [60, 54, 70];
        const c = a ? [p.data[si], p.data[si + 1], p.data[si + 2]] : checker;
        for (let dy = 0; dy < S; dy++)
          for (let dx = 0; dx < S; dx++) {
            const di = ((oy + y * S + dy) * sheet.width + ox + x * S + dx) * 4;
            let col = c;
            // grid line every pixel (dim), every 4 px brighter
            if (dx === 0 || dy === 0)
              col =
                ((X0 + x) % 4 === 0 && dx === 0) || ((Y0 + y) % 4 === 0 && dy === 0)
                  ? [120, 200, 120]
                  : c.map((v) => v * 0.8);
            sheet.data.set([...col, 255], di);
          }
      }
  }),
);
if (guides) {
  const put = (x, y, ox, oy, c) => {
    if (x < 0 || y < 0 || x >= W * S || y >= H * S) return;
    sheet.data.set(c, ((oy + y) * sheet.width + ox + x) * 4);
  };
  rows.forEach((frames, row) =>
    frames.forEach((p, n) => {
      const ox = n * (W * S + gap);
      const oy = row * (H * S + gap);
      const opaque = [];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          if (p.data[((Y0 + y) * p.width + X0 + x) * 4 + 3]) opaque.push([x, y]);
      if (!opaque.length) return;
      const ys = opaque.map(([, y]) => y);
      const through = (yy, bottom, color) => {
        const xs = opaque.filter(([, y]) => y === yy).map(([x]) => x);
        const cx = ((xs[0] + xs.at(-1)) / 2 + 0.5) * S;
        const cy = (yy + (bottom ? 1 : 0)) * S;
        for (let t = -W * S; t <= W * S; t++) {
          put(Math.round(cx + t), Math.round(cy + t / 2), ox, oy, color);
          put(Math.round(cx + t), Math.round(cy - t / 2), ox, oy, color);
        }
      };
      through(Math.min(...ys), false, [255, 80, 80, 255]);
      through(Math.max(...ys), true, [80, 220, 255, 255]);
    }),
  );
}
fs.writeFileSync(out, PNG.sync.write(sheet));
