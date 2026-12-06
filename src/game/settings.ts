export interface Settings {
  /** Clock speed multiplier. Set with ?speed=N in the URL. */
  timeScale: number;
  /** Shows the debug readout and dev controls. On with ?dev in the URL. */
  dev: boolean;
  /** Dev mode: every dish cooks in this long, so the loop can be watched. Null = real times. */
  cookMs: number | null;
}

const DEV_COOK_MS = 3000;

export function readSettings(search: string): Settings {
  const params = new URLSearchParams(search);
  const speed = Number(params.get('speed'));
  return {
    timeScale: Number.isFinite(speed) && speed > 0 ? speed : 1,
    dev: params.has('dev'),
    cookMs: params.has('dev') ? DEV_COOK_MS : null,
  };
}
