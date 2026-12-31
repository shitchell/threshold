import type { Verb } from '../verb';

/** `shoot`: one loaded round is spent, at an aimed target; with none loaded it cannot be used (`empty`). */
const shoot: Verb = {
  aimed: true,
  spend: (state) => {
    const loaded = typeof state.loaded === 'number' ? state.loaded : 0;
    return loaded > 0 ? { state: { ...state, loaded: loaded - 1 } } : { refused: 'empty' };
  },
};

export default shoot;
