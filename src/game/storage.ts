import type { SaveStore } from '../sim/save';

export const SAVE_KEY = 'dine-of-the-dead.save';

/** Browser save store. Reads and writes fail quietly (e.g. private mode) rather than crashing. */
export const localSaveStore: SaveStore = {
  read() {
    try {
      return localStorage.getItem(SAVE_KEY);
    } catch {
      return null;
    }
  },
  write(data) {
    try {
      localStorage.setItem(SAVE_KEY, data);
    } catch (err) {
      console.warn('Could not save game', err);
    }
  },
};
