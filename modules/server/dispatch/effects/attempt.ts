import type { EffectType } from '../apply';
import { decider, failed } from '../records';

/**
 * `attempt`: a best-effort group, all of it or none of it, whose failure undoes nothing else.
 * - failed: the group holds an effect this server does not build (`not-built`): that is no failure of the Game's to
 *   carry on from, and the batch is refused by that effect's name.
 * - not applicable: an effect of the group failed (`group-failed`): the group is as if it had not run, and the batch carries on.
 * - applied: otherwise (`group-applied`).
 */
const attempt: EffectType = ({ effects }, on) => {
  const group = on.apart(effects);
  const stopped = group.find(failed);
  if (stopped === undefined) return { outcome: 'applied', reason: 'group-applied', data: {}, group };
  return decider(stopped).reason === 'not-built' ? { outcome: 'failed', reason: 'not-built', data: {}, group } : { outcome: 'not-applicable', reason: 'group-failed', data: {}, group };
};

export default attempt;
