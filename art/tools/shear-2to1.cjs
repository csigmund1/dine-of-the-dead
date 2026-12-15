// Usage: node art/tools/shear-2to1.cjs in.png out.png [up|down]
// Puts a flat front-view object (a fence, a gate) onto the floor's 2:1 line by shifting each
// column vertically: `up` (default) raises column x by floor(x / 2), so the object's base rises to
// the right like the back-left wall and the street's edges; `down` lowers it (the back-right
// wall's direction). For a flat object this is exact: pixels only move up or down, none are
// redrawn. The canvas grows by ceil(width / 2) rows.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const [inp, out, dir = 'up'] = process.argv.slice(2);
if (!inp || !out || !['up', 'down'].includes(dir)) {
  console.error('usage: shear-2to1.cjs in.png out.png [up|down]');
  process.exit(1);
}
const src = PNG.sync.read(fs.readFileSync(inp));
const extra = Math.ceil(src.width / 2);
const dst = new PNG({ width: src.width, height: src.height + extra });
for (let x = 0; x < src.width; x++) {
  const shift = dir === 'up' ? extra - Math.floor(x / 2) : Math.floor(x / 2);
  for (let y = 0; y < src.height; y++) {
    const i = (y * src.width + x) * 4,
      j = ((y + shift) * src.width + x) * 4;
    src.data.copy(dst.data, j, i, i + 4);
  }
}
fs.writeFileSync(out, PNG.sync.write(dst));
console.log(`${out}: ${dst.width}×${dst.height} (${dir})`);
