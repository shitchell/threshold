import type { Words } from '..';
import { amount, type Show } from '../amount';

type Told = { outcome: string; reason: string; who: string; metric: string; from?: number | boolean; to?: number | boolean } & Show;

/** A value that was put in place of another: told to its holder as it is, and to anybody else by the holder's name. One that could not: why. */
const set: Words<Told> = ({ outcome, reason, who, metric, from, to, unit, decimals }, viewer) => {
  const shown = (value: number | boolean | undefined) => amount(value, { unit, decimals }, viewer);
  if (outcome === 'applied') return [`${who === viewer.name ? '' : `${who}: `}${metric} ${shown(from)} → ${shown(to)}`];
  if (outcome !== 'failed') return [];
  if (reason === 'empty-budget') return [`No ${metric} left.`];
  if (reason === 'not-yours') return [`${metric} is not this Game's to change.`];
  if (reason === 'not-whole') return [`${metric} is a whole number, and takes no fraction.`];
  return [reason === 'wrong-type' ? `${metric} cannot take that value.` : `There is no ${metric} there to change.`];
};

export default set;
