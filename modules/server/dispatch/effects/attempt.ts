import type { EffectType } from '../apply';
import { failed } from '../records';

/**
 * `attempt`: a best-effort group, all of it or none of it, whose failure undoes nothing else.
 * - not applicable: an effect of the group failed (`group-failed`): the group is as if it had not run, and the batch carries on.
 * - applied: otherwise (`group-applied`).
 */
const attempt: EffectType = ({ effects }, on) => {
  const group = on.apart(effects);
  return group.some(failed) ? { outcome: 'not-applicable', reason: 'group-failed', data: {}, group } : { outcome: 'applied', reason: 'group-applied', data: {}, group };
};

export default attempt;
