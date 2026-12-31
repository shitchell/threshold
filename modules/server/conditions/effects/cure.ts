import type { EffectType } from '../../dispatch/apply';
import { keyOf } from '../carried';

/**
 * `cure`: a condition ends for its holder, by their name: the action its Game names as `endsOn` ran about them.
 * - not applicable: nobody of that name is here, or they do not hold it (`not-held`).
 * - applied: they hold it no longer (`ended`).
 */
const cure: EffectType = ({ who, condition }, on) => {
  const id = String(condition);
  const carried = on.held.carried.get(String(who));
  const data = { who: String(who), condition: on.library.conditions.get(id)?.name ?? id };
  if (carried === undefined || !Object.hasOwn(carried, keyOf(id))) return { outcome: 'not-applicable', reason: 'not-held', data };
  delete carried[keyOf(id)];
  return { outcome: 'applied', reason: 'ended', data };
};

export default cure;
