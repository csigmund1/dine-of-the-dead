import { browserStore } from './browserStore';

/**
 * The player's choices about the game itself, made on the scrapbook's Settings page. They belong to
 * the browser and not to the diner, so they are kept apart from the save: a new diner or a discarded
 * save leaves them alone.
 */
export interface Preferences {
  /** Every change on screen is made at once. The device's own setting is not followed (user). */
  reducedMotion: boolean;
}

export const PREFERENCES_KEY = 'dine-of-the-dead.preferences';
const DEFAULTS: Preferences = { reducedMotion: false };

/** What was kept; anything missing or unreadable is as it is to begin with. */
export function parsePreferences(kept: string | null): Preferences {
  try {
    const { reducedMotion } = JSON.parse(kept ?? '{}') as Record<string, unknown>;
    return {
      reducedMotion: typeof reducedMotion === 'boolean' ? reducedMotion : DEFAULTS.reducedMotion,
    };
  } catch {
    return DEFAULTS;
  }
}

const store = browserStore(PREFERENCES_KEY);
let preferences = parsePreferences(store.read());

/** Whether windows change at once instead of moving. Ask each time: it can change while one is open. */
export const reducedMotion = (): boolean => preferences.reducedMotion;

/** It holds until the page is closed even where nothing can be kept. */
export function setReducedMotion(on: boolean): void {
  preferences = { ...preferences, reducedMotion: on };
  store.write(JSON.stringify(preferences));
}
