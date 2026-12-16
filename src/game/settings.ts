import { isPresetId, type PresetId } from '../sim/presets';

export interface Settings {
  /** Clock speed multiplier. Set with ?speed=N in the URL. */
  timeScale: number;
  /** Shows the debug readout and dev controls. On with ?dev in the URL. */
  dev: boolean;
  /** Dev mode: every dish cooks in this long, so the loop can be watched. Null = real times. */
  cookMs: number | null;
  /** Dev mode: the ready-made restaurant to play instead of the player's own (?preset=late). */
  preset: PresetId | null;
}

const DEV_COOK_MS = 3000;

export function readSettings(search: string): Settings {
  const params = new URLSearchParams(search);
  const speed = Number(params.get('speed'));
  const preset = params.get('preset');
  return {
    timeScale: Number.isFinite(speed) && speed > 0 ? speed : 1,
    dev: params.has('dev'),
    cookMs: params.has('dev') ? DEV_COOK_MS : null,
    preset: params.has('dev') && isPresetId(preset) ? preset : null,
  };
}

/** The address's options changed to open this preset, or the player's own game (null). */
export function searchForPreset(search: string, preset: PresetId | null): string {
  const params = new URLSearchParams(search);
  if (preset) params.set('preset', preset);
  else params.delete('preset');
  return `?${params}`;
}
