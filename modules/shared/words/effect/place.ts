import type { Words } from '..';

/** A thing that was put somewhere: told to a traveler as "you", and of anything else by its name. */
const place: Words<{ outcome: string; thing?: string; at?: string }> = ({ outcome, thing, at }, viewer) => {
  if (outcome === 'applied') return [`${thing === viewer.name ? 'You are' : `${thing} is`} now at ${at}.`];
  return outcome === 'failed' ? [`There is nowhere to put ${thing}.`] : [];
};

export default place;
