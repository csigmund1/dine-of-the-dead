// Capture a draft sprite at 1× using the running game's tile, art and Phaser scene.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: 'string', default: 'http://localhost:5173' },
    tile: { type: 'string', default: '2,0' },
    direction: { type: 'string', default: 'sw' },
  },
});
const [sheetPath, output] = positionals;
assert.equal(positionals.length, 2, 'Pass finished/sheet.json and a new preview directory');
const coords = values.tile.split(',').map(Number);
assert(/^\d+,\d+$/.test(values.tile), 'Pass --tile as col,row');
const tile = { col: coords[0], row: coords[1] };

const sheet = JSON.parse(await readFile(sheetPath, 'utf8'));
const firstFrames = sheet.frames.filter(
  (frame, index) => index === 0 || frame.direction !== sheet.frames[index - 1].direction,
);
const facing = firstFrames.findIndex((frame) => frame.direction === values.direction);
assert(facing >= 0, `No frame in direction ${values.direction}`);

const dataUrl = async (path) =>
  `data:image/png;base64,${(await readFile(path)).toString('base64')}`;
const drafts = await Promise.all(
  firstFrames.map(async ({ file, direction }) => ({
    url: await dataUrl(join(dirname(sheetPath), 'frames', file)),
    label: direction.toUpperCase(),
    anchor: sheet.anchor,
  })),
);

const index = JSON.parse(await readFile('art/sprites.json', 'utf8')).sprites;
const references = await Promise.all(
  [
    ['furniture', 'stove', 'stove-sw-0', 'Stove'],
    ['furniture', 'oven', 'oven-sw-0', 'Oven'],
    ['furniture', 'sink', 'sink-sw-0', 'Sink'],
    ['furniture', 'counter', 'counter-sw-0', 'Counter'],
    ['worker', 'worker', 'idle-se-0', 'Worker'],
  ].map(async ([sprite, folder, file, label]) => ({
    url: await dataUrl(`art/final/${folder}/${file}.png`),
    label,
    anchor: [index[sprite].anchor.x, index[sprite].anchor.y],
  })),
);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 700, height: 470 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(values.url);
  await page.waitForFunction(() =>
    window.__game?.scene.getScene('Restaurant')?.textures.exists('ph-floor-a'),
  );
  const { comparison, clip } = await page.evaluate(
    async ({ drafts, references, facing, name, tile }) => {
      const { TILE_W, TILE_H, tileToWorld, depthAt } = await import('/src/game/iso.ts');
      const scene = window.__game.scene.getScene('Restaurant');
      const state = window.__session.state;
      if (tile.col >= state.floorSize || tile.row >= state.floorSize) {
        throw new Error('Preview tile is off the restaurant floor');
      }
      if (state.items.some((item) => item.tile.col === tile.col && item.tile.row === tile.row)) {
        throw new Error('Preview tile is occupied by existing furniture');
      }
      scene.cameras.main.setZoom(1);
      const foot = tileToWorld(tile);
      const load = async ({ url, ...entry }) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return { ...entry, image };
      };
      const entries = await Promise.all([...drafts, ...references].map(load));
      const inGame = entries[facing];
      scene.textures.addImage('draft-sprite-preview', inGame.image);
      const sprite = scene.add
        .image(foot.x, foot.y, 'draft-sprite-preview')
        .setOrigin(inGame.anchor[0] / inGame.image.width, inGame.anchor[1] / inGame.image.height)
        .setDepth(depthAt(foot));
      scene.view.world(sprite);

      const canvas = document.createElement('canvas');
      const cell = 62;
      const groupGap = 14;
      canvas.width = 24 + cell * entries.length + groupGap;
      canvas.height = 124;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#120d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#d9e0e4';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText(`${name[0].toUpperCase() + name.slice(1)} · 1×`, 14, 20);
      ctx.fillText('Existing game sprites · 1×', 14 + cell * drafts.length + groupGap, 20);
      const floor = scene.textures.get('ph-floor-a').getSourceImage();
      ctx.font = '10px system-ui';
      ctx.textAlign = 'center';
      entries.forEach(({ label, image, anchor }, i) => {
        const x = 12 + cell / 2 + cell * i + (i < drafts.length ? 0 : groupGap);
        const y = 87;
        ctx.drawImage(floor, x - TILE_W / 2, y - TILE_H / 2);
        ctx.drawImage(image, x - anchor[0], y - anchor[1]);
        ctx.fillText(label, x, 113);
      });
      // Calculate the crop at 1× after Phaser has updated its camera transform.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const last = state.floorSize - 1;
      const left = scene.tileToScreen({ col: 0, row: last }).x - TILE_W / 2 - 12;
      const right = scene.tileToScreen({ col: last, row: 0 }).x + TILE_W / 2 + 12;
      const top = scene.tileToScreen({ col: 0, row: 0 }).y - 64;
      const bottom = scene.tileToScreen({ col: last, row: last }).y + TILE_H / 2 + 12;
      const bounds = scene.sys.game.canvas.getBoundingClientRect();
      return {
        comparison: canvas.toDataURL('image/png').split(',')[1],
        clip: { x: bounds.x + left, y: bounds.y + top, width: right - left, height: bottom - top },
      };
    },
    { drafts, references, facing, name: sheet.animation, tile },
  );

  assert.deepEqual(errors, []);
  await mkdir(output);
  await writeFile(join(output, 'comparison-1x.png'), Buffer.from(comparison, 'base64'));
  await page.screenshot({ clip, path: join(output, 'restaurant-1x.png') });
} finally {
  await browser.close();
}
