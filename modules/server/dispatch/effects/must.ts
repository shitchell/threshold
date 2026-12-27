import type { EffectType } from '../apply';

/**
 * `must`: a group in which "not applicable" counts as failed.
 * - failed: an effect of the group failed (`failed`), or was not applicable (`not-applicable`).
 * - applied: every effect of the group applied (`group-applied`).
 */
const must: EffectType = ({ effects }, on) => {
  const group = on.group(effects);
  const stopped = group.find((each) => each.outcome !== 'applied');
  return stopped === undefined ? { outcome: 'applied', reason: 'group-applied', data: {}, group } : { outcome: 'failed', reason: stopped.outcome, data: {}, group };
};

export default must;
