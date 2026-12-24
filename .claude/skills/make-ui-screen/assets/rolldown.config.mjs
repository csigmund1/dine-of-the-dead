// Bundles a mockup's src/main.ts together with the game's own code, so both draw with the same font, tags and buttons.
// Adapt a copy in art/review/<screen>/roundN/, then run there: ../../../../node_modules/.bin/rolldown -c
// In the mockup: import { Tags } from '@game/ui/tags'. Put out/main.js into the page with your build.py.
import path from 'path';
const game = path.resolve('../../../../src/game');
const plugin = {
  name: 'game',
  resolveId(source, from) {
    if (source.startsWith('@game/')) return this.resolve(path.join(game, source.slice(6)), from);
    if (source.endsWith('.css')) return 'no-css';
  },
  load: (id) => (id === 'no-css' ? '' : undefined),
};
export default {
  input: 'src/main.ts',
  plugins: [plugin],
  output: { file: 'out/main.js', format: 'iife' },
};
