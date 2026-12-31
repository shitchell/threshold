import { travelerOf } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `raise`: a follow-on action, queued to run as a batch of its own once this one has committed; `on` gives it meaning. It changes nothing itself.
 * Its record names who and what the follow-on is about, a traveler by their name, and keeps the ids of those things for the follow-on.
 * - failed: what is raised is no name of an action (`not-an-action`).
 * - applied: otherwise (`queued`).
 */
const raise: EffectType = ({ action, about }) => {
  if (typeof action !== 'string' || action === '') return { outcome: 'failed', reason: 'not-an-action', data: {} };
  const { who, target, amount } = (typeof about === 'object' && about !== null ? about : {}) as Record<string, unknown>;
  return {
    outcome: 'applied',
    reason: 'queued',
    data: { action, ...(typeof who === 'string' ? { who: travelerOf(who) ?? who } : {}), ...(typeof target === 'string' ? { target: travelerOf(target) ?? target } : {}), ...(typeof amount === 'number' ? { amount } : {}) },
    about: { ...(typeof who === 'string' ? { who } : {}), ...(typeof target === 'string' ? { target } : {}) },
  };
};

export default raise;
