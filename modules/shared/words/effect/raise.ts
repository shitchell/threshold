import type { Words } from '..';

type Told = { outcome: string; reason: string; action?: string; message?: string; effect?: string };

/** A follow-on prints itself when it runs, so the raise has no line. One that could not run says why, to who acted. */
const raise: Words<Told> = ({ outcome, reason, action, message, effect }) => {
  if (outcome !== 'failed') return [];
  if (reason === 'rule-broke') return [`${action} did not happen: the Game's own rule for it broke (${message}).`];
  if (reason === 'effect-not-built') return [`${action} did not happen: this server cannot apply the effect ${effect} yet.`];
  return ['The Game raised what is no action.'];
};

export default raise;
