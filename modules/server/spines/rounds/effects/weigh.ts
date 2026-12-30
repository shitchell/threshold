import type { EffectType } from '../../../dispatch/apply';
import type { Flow } from '../flow';

/**
 * `weigh`: a traveler's pick in the running poll weighs so many times what it did — the pick they made, or the one
 * they make before the poll ends. Once a poll for each traveler. Only they are told.
 * - failed: what it multiplies by is no number above 0 (`not-a-weight`).
 * - not applicable: no poll runs (`no-poll`); their pick was weighed in this poll (`weighed-already`).
 * - applied: otherwise (`weighed`).
 */
const weigh: EffectType = ({ who, by }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const id = String(who);
  if (typeof by !== 'number' || !Number.isFinite(by) || by <= 0) return { outcome: 'failed', reason: 'not-a-weight', data: { who: id } };
  if (flow.poll === undefined) return { outcome: 'not-applicable', reason: 'no-poll', data: { who: id, by } };
  if (flow.weighed[id] !== undefined) return { outcome: 'not-applicable', reason: 'weighed-already', data: { who: id, by } };
  flow.weighed[id] = by;
  return { outcome: 'applied', reason: 'weighed', data: { who: id, by }, only: id };
};

export default weigh;
