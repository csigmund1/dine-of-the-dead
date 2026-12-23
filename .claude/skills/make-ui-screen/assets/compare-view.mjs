// Draws the same diner in the approved mockup and in the real game and counts differing pixels.
// From the bookcase: adapt a copy. Needs the dev server. Usage: node compare-view.mjs <folder for pictures>
// The real game beside the mockup, on the same diner.
import { chromium } from '@playwright/test';
import path from 'path';
import fs from 'fs';
const out = process.argv[2];
const b = await chromium.launch();
const VP = { desk: [1280, 720], land: [844, 390], up: [390, 844] };
for (const vp of ['desk', 'land', 'up']) {
  const [w, h] = VP[vp];
  const g = await b.newPage({ viewport: { width: w, height: h } });
  g.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 500)));
  g.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await g.goto('http://localhost:5173/?dev&preset=late');
  await g.waitForFunction(() => window.__session);
  await g.evaluate(() => {
    const s = window.__session.state;
    s.level = 12;
    s.knownRecipes = [];
    s.coins = 9400;
    s.ownedBooks = [
      'graveyardGrill',
      'deadOfMorning',
      'sweetRotSweets',
      'butchersCrypt',
      'witchsCauldron',
      'gutNoodleHouse',
    ];
  });
  const known = await g.evaluate(
    `import('/src/sim/books.ts').then(m=>{const s=window.__session.state;s.knownRecipes=m.recipesTaught(s.ownedBooks,12)})`,
  );
  await g.evaluate(() => {
    const sc = window.__game?.scene?.getScene('Restaurant');
    if (sc) sc.settings = { ...sc.settings, cookMs: null };
  });
  await g.getByRole('button', { name: 'Cookbook' }).click();
  await g.getByRole('button', { name: 'Cook from The Graveyard Grill' }).first().waitFor();
  await g.waitForTimeout(300);
  const shot = async (n) => {
    await g.screenshot({ path: `${out}/g-${vp}-${n}.png` });
    return g.evaluate(() => {
      const c = document.querySelector('.bookcase-canvas');
      return {
        w: c.width,
        h: c.height,
        d: [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data],
      };
    });
  };
  const G = { case: await shot('case') };
  await g.getByRole('button', { name: 'Cook from The Graveyard Grill' }).click();
  await g.getByRole('button', { name: 'Next page' }).waitFor();
  await g.waitForTimeout(500);
  await g.mouse.move(2, 2);
  await g.waitForTimeout(700);
  G.book = await shot('book');
  await g.keyboard.press('ArrowRight');
  await g.waitForTimeout(1000);
  G.page2 = await shot('page2');
  const m = await b.newPage();
  await m.addInitScript(() => {
    window.MANUAL = true;
  });
  await m.goto(
    'file://' + path.resolve('art/review/bookcase/round9/bookcase.html') + `#pre=six&vp=${vp}`,
  );
  await m.waitForFunction(() => window.ready);
  const M = await m.evaluate(
    (coins) => {
      st.coins = coins;
      makeSpines();
      const run = (ms) => {
        for (let i = 0; i < ms; i += 10) step(10);
      };
      const d = () => {
        const c = $('main');
        return {
          w: c.width,
          h: c.height,
          d: [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data],
        };
      };
      const o = {};
      step(0);
      openFrom('books');
      run(2500);
      o.case = d();
      openIt();
      run(1500);
      o.book = d();
      flip(1);
      run(1500);
      o.page2 = d();
      return o;
    },
    await g.evaluate(() => window.__session.state.coins),
  );
  for (const k in M) {
    const a = M[k],
      c = G[k];
    if (a.w !== c.w || a.h !== c.h) {
      console.log(vp, k, 'SIZE', a.w, a.h, c.w, c.h);
      continue;
    }
    let n = 0,
      x0 = 1e9,
      y0 = 1e9,
      x1 = -1,
      y1 = -1;
    for (let i = 0; i < a.d.length; i += 4)
      if (
        a.d[i + 3] !== c.d[i + 3] ||
        (a.d[i + 3] &&
          (a.d[i] !== c.d[i] || a.d[i + 1] !== c.d[i + 1] || a.d[i + 2] !== c.d[i + 2]))
      ) {
        n++;
        const x = (i / 4) % a.w,
          y = Math.floor(i / 4 / a.w);
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    console.log(vp, k, n, 'differ', n ? [x0, y0, x1, y1].join() : '');
  }
  await g.close();
  await m.close();
}
await b.close();
