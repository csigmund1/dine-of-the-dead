import { presetState, type PresetId } from '../sim/presets';
import { serialize, type SaveStore } from '../sim/save';

const SAVE_KEY = 'dine-of-the-dead.save';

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

/**
 * Opens a preset as if it had been saved, and keeps nothing: every reload starts it afresh, and the
 * player's own save is not touched.
 */
export const presetStore = (id: PresetId): SaveStore => ({
  read: () => serialize(presetState(id), Date.now()),
  write: () => {},
});
