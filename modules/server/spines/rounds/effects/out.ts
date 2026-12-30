import type { EffectType } from '../../../dispatch/apply';
import type { Flow } from '../flow';

/**
 * `out`: a traveler who came while a round runs is held out of it: they watch, and play from the next round.
 * - not applicable: they are held out already (`out-already`).
 * - applied: otherwise (`held-out`).
 */
const out: EffectType = ({ who }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const id = String(who);
  if (flow.out.includes(id)) return { outcome: 'not-applicable', reason: 'out-already', data: { who: id } };
  flow.out.push(id);
  return { outcome: 'applied', reason: 'held-out', data: { who: id }, only: id };
};

export default out;
