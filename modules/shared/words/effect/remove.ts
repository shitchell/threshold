import type { Words } from '..';

/** A thing that is out of the Room for good; and why a traveler is not. */
const remove: Words<{ outcome: string; thing?: string }> = ({ outcome, thing }) => {
  if (outcome === 'applied') return [`${thing} is gone.`];
  return outcome === 'failed' ? [`${thing} cannot be removed: a traveler leaves a Room by their own way out.`] : [];
};

export default remove;
