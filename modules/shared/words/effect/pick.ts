import type { Words } from '..';

type Told = { outcome: string; reason: string; card: string; right?: boolean };

/** A pick, said to the picker: the card, and whether it was right where the poll has a right card. One that could not be made: why. */
const pick: Words<Told> = ({ outcome, reason, card, right }) => {
  if (outcome === 'applied') return [`You pick ${card}.${right === undefined ? '' : right ? ' Right.' : ' Wrong.'}`];
  if (outcome !== 'failed') return [];
  if (reason === 'finished') return ['You have answered this one already.'];
  if (reason === 'same-card') return [`You picked ${card} already.`];
  if (reason === 'picked') return ['You have picked already.'];
  if (reason === 'own-answer') return [`${card} is your own answer.`];
  return [`There is no card ${card} to pick.`];
};

export default pick;
