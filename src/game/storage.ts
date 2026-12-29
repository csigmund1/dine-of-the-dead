import { browserStore } from './browserStore';
import { presetState, type PresetId } from '../sim/presets';
import { serialize, type SaveStore } from '../sim/save';

export const localSaveStore = browserStore('dine-of-the-dead.save');

/**
 * Opens a preset as if it had been saved, and keeps nothing: every reload starts it afresh, and the
 * player's own save is not touched.
 */
export const presetStore = (id: PresetId): SaveStore => ({
  read: () => serialize(presetState(id), Date.now()),
  write: () => {},
});
