import type { Words } from '..';

/** A condition someone now carries: told to them, and to anybody else by their name. One the library does not hold: that. */
const afflict: Words<{ outcome: string; reason: string; who: string; condition: string }> = ({ outcome, reason, who, condition }, viewer) => {
  if (outcome === 'applied') return [who === viewer.name ? `You are ${condition}.` : `${who} is ${condition}.`];
  return outcome === 'failed' && reason === 'no-such-condition' ? [`There is no condition called ${condition}.`] : [];
};

export default afflict;
