import type { Words } from '..';

type Told = { outcome: string; reason: string; text?: string };

/** An answer, said to its author: that it is in. One that could not be sealed: why. */
const answer: Words<Told> = ({ outcome, reason, text }) => {
  if (outcome === 'applied') return [`Your answer is in: ${text ?? ''}`];
  if (outcome !== 'failed') return [];
  return [reason === 'answered' ? 'You have answered this round already.' : 'An answer needs some words.'];
};

export default answer;
