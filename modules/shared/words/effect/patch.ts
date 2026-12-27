import type { Words } from '..';

type Told = { outcome: string; reason: string; key?: string; expected?: string; got?: string };

/** A change to a Room's state has no line: what the state means is shown by the view. One that could not be made says why. */
const patch: Words<Told> = ({ outcome, reason, key, expected, got }) => {
  if (outcome !== 'failed') return [];
  if (reason === 'unknown-key') return [`The state of this Game has no key "${key}".`];
  if (reason === 'wrong-type') return [`The state of this Game keeps a ${expected} under "${key}", not ${got === 'undefined' ? 'nothing' : `a ${got}`}.`];
  return ['That change cannot be made to the state of this Game.'];
};

export default patch;
