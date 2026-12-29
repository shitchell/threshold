import type { Words } from '..';

/** A mark that stays on a thing: told to a traveler as "you", and of anything else by its name. */
const mark: Words<{ outcome: string; target?: string; visual?: string; tint?: string }> = ({ outcome, target, visual, tint }, viewer) => {
  if (outcome === 'applied') return [`${target === viewer.name ? 'You are' : `${target} is`} marked: ${visual}${tint === undefined ? '' : ` (${tint})`}.`];
  return outcome === 'failed' ? ['The Game made a mark that has no name.'] : [];
};

export default mark;
