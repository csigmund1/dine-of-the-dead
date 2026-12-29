import { isPresetId, type PresetId } from '../sim/presets';
import { isCustomerKind, type CustomerKind } from '../sim/vips';
import { isZombieSprite, type ZombieSprite } from './pose';

export interface Settings {
  /** Clock speed multiplier. Set with ?speed=N in the URL. */
  timeScale: number;
  /** Shows the debug readout and dev controls. On with ?dev in the URL. */
  dev: boolean;
  /** Dev mode: every dish cooks in this long, so the loop can be watched. Null = real times. */
  cookMs: number | null;
  /** Dev mode: the ready-made restaurant to play instead of the player's own (?preset=late). */
  preset: PresetId | null;
  /** Dev mode: draws every zombie with this sprite, to see it in the game (?look=zombie-glutton). */
  look: ZombieSprite | null;
  /**
   * Dev mode: every zombie comes as this kind, by the real rules but at any level
   * (?vip=high-roller; ?vip=normal for no VIPs). See rollKind.
   */
  vip: CustomerKind | null;
  /** Dev mode: the prototype of the frenzy meter and its bubbles (?dev&frenzy; see sim/frenzy.ts). */
  frenzy: boolean;
}

const DEV_COOK_MS = 3000;

export function readSettings(search: string): Settings {
  const params = new URLSearchParams(search);
  const dev = params.has('dev');
  const speed = Number(params.get('speed'));
  const preset = params.get('preset');
  const look = params.get('look');
  const vip = params.get('vip');
  return {
    timeScale: Number.isFinite(speed) && speed > 0 ? speed : 1,
    dev,
    cookMs: dev ? DEV_COOK_MS : null,
    preset: dev && isPresetId(preset) ? preset : null,
    look: dev && isZombieSprite(look) ? look : null,
    vip: dev && isCustomerKind(vip) ? vip : null,
    frenzy: dev && params.has('frenzy'),
  };
}

/** The address's options changed to open this preset, or the player's own game (null). */
export function searchForPreset(search: string, preset: PresetId | null): string {
  const params = new URLSearchParams(search);
  if (preset) params.set('preset', preset);
  else params.delete('preset');
  return `?${params}`;
}
