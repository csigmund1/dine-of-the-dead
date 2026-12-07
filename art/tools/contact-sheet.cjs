// Usage: node sheet.cjs out.png scale x0 y0 w h frame.png...  (crops each frame, upscales, adds grid + row/col ticks)
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const [out, scaleS, x0S, y0S, wS, hS, ...files] = process.argv.slice(2);
const [S, X0, Y0, W, H] = [scaleS, x0S, y0S, wS, hS].map(Number);
const frames = files.map((f) => PNG.sync.read(fs.readFileSync(f)));
const gap = 6;
const sheet = new PNG({ width: frames.length * (W * S + gap), height: H * S });
for (let i = 0; i < sheet.data.length; i += 4) sheet.data.set([40, 36, 48, 255], i);
frames.forEach((p, n) => {
  const ox = n * (W * S + gap);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const si = ((Y0 + y) * p.width + (X0 + x)) * 4;
      const a = p.data[si + 3];
      const checker = (x + y) % 2 ? [70, 64, 80] : [60, 54, 70];
      const c = a ? [p.data[si], p.data[si + 1], p.data[si + 2]] : checker;
      for (let dy = 0; dy < S; dy++)
        for (let dx = 0; dx < S; dx++) {
          const di = ((y * S + dy) * sheet.width + ox + x * S + dx) * 4;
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
});
fs.writeFileSync(out, PNG.sync.write(sheet));
