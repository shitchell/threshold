import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `remove`: a thing is out of the Room for good.
 * - not applicable: the thing is not in this Room (`no-such-thing`).
 * - failed: it is a traveler, who goes out of a Room by their own exit or by `eliminate` (`a-traveler`).
 * - applied: otherwise (`removed`).
 */
const remove: EffectType = ({ thing }, on) => {
  const removed = on.thing(thing);
  if (removed === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { thing: called(thing) } };
  if (removed.kind === 'traveler') return { outcome: 'failed', reason: 'a-traveler', data: { thing: removed.name } };
  on.held.things.delete(removed.id);
  return { outcome: 'applied', reason: 'removed', data: { thing: removed.name } };
};

export default remove;
