import { outcome } from '../../../shared/view/blocks/result';
import type { EffectType } from '../apply';

/**
 * `resolve`: the Room ends, with this outcome.
 * - not applicable: the Room has ended already (`already-resolved`).
 * - failed: what it is given is no outcome (`not-an-outcome`).
 * - applied: otherwise (`resolved`).
 */
const resolve: EffectType = ({ outcome: given }, on) => {
  const read = outcome.safeParse(given);
  if (!read.success) return { outcome: 'failed', reason: 'not-an-outcome', data: {} };
  if (on.held.outcome !== undefined) return { outcome: 'not-applicable', reason: 'already-resolved', data: {} };
  on.held.outcome = read.data;
  return { outcome: 'applied', reason: 'resolved', data: { ...read.data } };
};

export default resolve;
