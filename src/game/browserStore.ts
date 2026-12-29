import type { SaveStore } from '../sim/save';

/**
 * One entry of the browser's storage. Reads and writes fail quietly (e.g. private mode) rather than
 * crashing.
 */
export const browserStore = (key: string): SaveStore => ({
  read() {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write(data) {
    try {
      localStorage.setItem(key, data);
    } catch (err) {
      console.warn(`Could not keep ${key}`, err);
    }
  },
});
