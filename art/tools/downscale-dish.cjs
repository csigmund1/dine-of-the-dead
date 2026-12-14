// Scales a 24×24 dish down to 20×20 (5/6), its lowest pixels on the last row. Usage:
// node art/tools/downscale-dish.cjs in.png out.png nearest|area|mode ("mode": majority colour per pixel, used for the brain burger; snap and outline after).
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const [inF, outF, method] = process.argv.slice(2);
const a = PNG.sync.read(fs.readFileSync(inF));
const N = 20,
  f = a.width / N;
const o = new PNG({ width: N, height: N });
const px = (x, y) => {
  const i = (y * a.width + x) * 4;
  return [...a.data.slice(i, i + 4)];
};
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    let out;
    if (method === 'nearest') out = px(Math.floor((x + 0.5) * f), Math.floor((y + 0.5) * f));
    else {
      // weighted samples over the source area
      const acc = new Map();
      let wsum = 0,
        wop = 0,
        rgb = [0, 0, 0];
      for (let sy = Math.floor(y * f); sy < Math.ceil((y + 1) * f); sy++)
        for (let sx = Math.floor(x * f); sx < Math.ceil((x + 1) * f); sx++) {
          const w =
            (Math.min(sx + 1, (x + 1) * f) - Math.max(sx, x * f)) *
            (Math.min(sy + 1, (y + 1) * f) - Math.max(sy, y * f));
          if (w <= 0) continue;
          const p = px(sx, sy);
          wsum += w;
          if (p[3] < 128) continue;
          wop += w;
          const k = p.slice(0, 3).join(',');
          acc.set(k, (acc.get(k) || 0) + w);
          rgb = rgb.map((v, i) => v + p[i] * w);
        }
      if (wop / wsum < 0.5) out = [0, 0, 0, 0];
      else if (method === 'mode') {
        const k = [...acc].sort((p, q) => q[1] - p[1])[0][0];
        out = [...k.split(',').map(Number), 255];
      } else out = [...rgb.map((v) => Math.round(v / wop)), 255];
    }
    o.data.set(out, (y * N + x) * 4);
  }
// put the lowest opaque row on the frame's last row
let low = -1;
for (let y = N - 1; y >= 0 && low < 0; y--)
  for (let x = 0; x < N; x++)
    if (o.data[(y * N + x) * 4 + 3]) {
      low = y;
      break;
    }
const s = new PNG({ width: N, height: N });
const dy = N - 1 - low;
for (let y = 0; y + dy < N; y++) o.data.copy(s.data, (y + dy) * N * 4, y * N * 4, (y + 1) * N * 4);
fs.writeFileSync(outF, PNG.sync.write(s));
