export interface Settings {
  /** Clock speed multiplier. Set with ?speed=N in the URL. */
  timeScale: number;
  /** Shows the debug readout. On with ?dev in the URL. */
  dev: boolean;
}

export function readSettings(search: string): Settings {
  const params = new URLSearchParams(search);
  const speed = Number(params.get('speed'));
  return {
    timeScale: Number.isFinite(speed) && speed > 0 ? speed : 1,
    dev: params.has('dev'),
  };
}
