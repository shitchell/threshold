import type { EffectType } from '../../dispatch/apply';
import { keyOf } from '../carried';

/**
 * `tick`: the clock of a condition counts one tick for its holder, by their name. What remains of it is kept in ticks
 * (`v0:D58`); one that lasts until something ends it has nothing to count.
 * - not applicable: nobody of that name is here, or they do not hold it (`not-held`).
 * - applied: it has ticks left, or counts none (`ticked`); that was its last (`ended`), and they hold it no longer.
 */
const tick: EffectType = ({ who, condition }, on) => {
  const id = String(condition);
  const carried = on.held.carried.get(String(who));
  const left = carried?.[keyOf(id)];
  const data = { who: String(who), condition: on.library.conditions.get(id)?.name ?? id };
  if (carried === undefined || left === undefined || left === false) return { outcome: 'not-applicable', reason: 'not-held', data };
  if (left === true) return { outcome: 'applied', reason: 'ticked', data };
  if (left > 1) carried[keyOf(id)] = left - 1;
  else delete carried[keyOf(id)];
  return { outcome: 'applied', reason: left > 1 ? 'ticked' : 'ended', data: { ...data, left: Math.max(0, left - 1) } };
};

export default tick;
