import type { EffectType } from '../../../dispatch/apply';
import type { Flow } from '../flow';

/**
 * `look`: a traveler asks for the scoreboard. Outside a sealed step it is on every surface already; while one runs it
 * is put on theirs until the step ends, as their surface may read it.
 * - not applicable: it is on their surface already (`shown-already`).
 * - applied: otherwise (`shown`).
 */
const look: EffectType = ({ who }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const id = String(who);
  if (flow.looking.includes(id)) return { outcome: 'not-applicable', reason: 'shown-already', data: { who: id } };
  flow.looking.push(id);
  return { outcome: 'applied', reason: 'shown', data: { who: id }, only: id };
};

export default look;
