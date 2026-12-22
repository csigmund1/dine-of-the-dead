import { expect, test } from '@playwright/test';

test('the jar draws the same pixels as the approved renderer at every fill', async ({ page }) => {
  await page.goto('/');
  // Both renderers come from the dev server as modules, so this runs as text in the page.
  const differing = await page.evaluate(`(async () => {
    const [ported, approved] = await Promise.all([
      import('/src/game/ui/shelf/jar.ts'),
      import('/art/final/xp-jar/render.js'),
    ]);
    const images = await Promise.all(['jar-shell', 'jar-eye', 'jar-bone'].map(async (name) => {
      const image = new Image();
      image.src = '/assets/hud/' + name + '.png';
      await image.decode();
      return image;
    }));
    const jars = [ported, approved].map(({ createJarRenderer }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 90, height: 90 });
      return { canvas, draw: createJarRenderer(canvas, ...images) };
    });
    let pixels = 0;
    for (let percent = 0; percent <= 100; percent++) {
      const [a, b] = jars.map(({ canvas, draw }) => {
        draw(percent / 100, percent * 0.37, 1 + percent % 30);
        return canvas.getContext('2d').getImageData(0, 0, 90, 90).data;
      });
      for (let i = 0; i < a.length; i += 4)
        if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) pixels++;
    }
    return pixels;
  })()`);
  expect(differing).toBe(0);
});
