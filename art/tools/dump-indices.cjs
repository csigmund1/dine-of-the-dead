// Prints frames as palette-index characters (0-9a-z), '.' transparent. Usage: node dump.cjs x0 x1 y0 y1 files...
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const pal = fs
  .readFileSync('art/palette.hex', 'utf8')
  .split(/\s+/)
  .filter((l) => /^#?[0-9a-f]{6}$/i.test(l))
  .map((h) => h.replace('#', '').toLowerCase());
const chars = '0123456789abcdefghijklmnopqrstuvwxyz';
const [x0, x1, y0, y1] = process.argv.slice(2, 6).map(Number);
const frames = process.argv.slice(6).map((f) => PNG.sync.read(fs.readFileSync(f)));
const hdr =
  '   ' +
  frames
    .map(() => Array.from({ length: x1 - x0 }, (_, i) => String((x0 + i) % 10)).join(''))
    .join('  ');
console.log(hdr);
for (let y = y0; y < y1; y++) {
  console.log(
    String(y).padStart(2) +
      ' ' +
      frames
        .map((p) => {
          let s = '';
          for (let x = x0; x < x1; x++) {
            const i = (y * p.width + x) * 4;
            if (!p.data[i + 3]) {
              s += '.';
              continue;
            }
            const hex = [0, 1, 2].map((k) => p.data[i + k].toString(16).padStart(2, '0')).join('');
            const k = pal.indexOf(hex);
            s += k < 0 ? '?' : chars[k];
          }
          return s;
        })
        .join('  '),
  );
}
