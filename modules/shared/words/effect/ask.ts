import type { Words } from '..';

/** A question that was put shows as a block of the view of whoever was asked, so the effect has no line. One that could not be put says why. */
const ask: Words<{ outcome: string; reason: string; who?: string }> = ({ outcome, reason, who }, viewer) => {
  if (outcome !== 'failed') return [];
  if (reason === 'already-asked') return [`${who === viewer.name ? 'You have' : `${who} has`} a question to answer first.`];
  return ['The Game asked what is no question.'];
};

export default ask;
