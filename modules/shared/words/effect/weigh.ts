import type { Words } from '..';

/** A pick that weighs more, said to whose it is; one that no number can weigh: why. */
const weigh: Words<{ outcome: string; by?: number }> = ({ outcome, by }) => {
  if (outcome === 'applied') return [`Your pick weighs ${by ?? 1} times as much in this vote.`];
  return outcome === 'failed' ? ['A pick is weighed by a number above 0.'] : [];
};

export default weigh;
