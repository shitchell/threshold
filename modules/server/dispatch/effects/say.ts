import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `say`: a line of the Game's own, to one traveler or to the whole Room; `{who}` and `{target}` are filled with names. It changes nothing.
 * - not applicable: the one it is said to is not in this Room (`no-such-thing`), or is no traveler (`not-a-traveler`).
 * - failed: what is said is no text (`not-a-text`).
 * - applied: otherwise (`said`).
 */
const say: EffectType = ({ text, to }, on) => {
  if (typeof text !== 'string') return { outcome: 'failed', reason: 'not-a-text', data: {} };
  const heard = to === undefined ? undefined : on.thing(to);
  if (to !== undefined && heard === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { to: called(to) } };
  if (heard !== undefined && heard.kind !== 'traveler') return { outcome: 'not-applicable', reason: 'not-a-traveler', data: { to: heard.name } };
  const filled = text.replaceAll('{who}', on.names.who).replaceAll('{target}', on.names.target);
  return { outcome: 'applied', reason: 'said', data: { text: filled }, ...(heard === undefined ? {} : { only: heard.name }) };
};

export default say;
