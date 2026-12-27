import type { Words } from '..';

type Told = { outcome: string; reason: string; who: string; metric: string; from?: number | boolean; to?: number | boolean };

/** A value that was put in place of another: told to its holder as it is, and to anybody else by the holder's name. One that could not: why. */
const set: Words<Told> = ({ outcome, reason, who, metric, from, to }, viewer) => {
  if (outcome === 'applied') return [`${who === viewer.name ? '' : `${who}: `}${metric} ${from} → ${to}`];
  if (outcome !== 'failed') return [];
  if (reason === 'empty-budget') return [`No ${metric} left.`];
  return [reason === 'wrong-type' ? `${metric} cannot take that value.` : `There is no ${metric} there to change.`];
};

export default set;
