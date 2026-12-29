import { TIER_STARTS, tierOf, type Frenzy } from '../../sim/frenzy';
import { el } from './dom';
import './frenzyMeter.css';

/** PROTOTYPE: the frenzy meter over the diner, a plain bar (docs/plans/core-loop.md, step 1). */
export class FrenzyMeter {
  readonly root = el('div', { className: 'frenzy', role: 'meter', 'aria-label': 'Frenzy' });
  private readonly fill = el('div', { className: 'frenzy-fill' });
  private readonly words = el('div', { className: 'frenzy-words' });

  constructor() {
    const bar = el('div', { className: 'frenzy-bar' });
    const ticks = TIER_STARTS.map((share) => {
      const tick = el('div', { className: 'frenzy-tick' });
      tick.style.left = `${share * 100}%`;
      return tick;
    });
    bar.append(this.fill, ...ticks);
    this.root.append(bar, this.words);
  }

  update(frenzy: Frenzy): void {
    const share = Math.min(1, frenzy.meter / frenzy.full);
    const words = meterWords(frenzy);
    this.fill.style.width = `${share * 100}%`;
    this.root.dataset.tier = frenzy.isOn ? 'frenzy' : String(tierOf(frenzy) + 1);
    this.root.setAttribute('aria-valuenow', share.toFixed(2));
    if (this.words.textContent !== words) this.words.textContent = words;
  }
}

/** What stands under the bar. */
export function meterWords(frenzy: Frenzy): string {
  if (frenzy.isOn) return frenzy.combo > 1 ? `FRENZY! Combo ×${frenzy.combo}` : 'FRENZY!';
  return ['Tier 1', 'Tier 2: better tips', 'Tier 3: best tips'][tierOf(frenzy)] ?? '';
}
