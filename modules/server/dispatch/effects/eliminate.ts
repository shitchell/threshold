import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `eliminate`: a thing is put out. A traveler, as the Game's core answer says: `spectate` — they keep their seat and
 * watch, and use no action of the Game until the Room plays again; `leave` — they go back to the hub, once the unit
 * has ended. A thing that has health — a creature, a breakable — is gone from the Room. Anything else is left alone.
 * - not applicable: the thing is not in this Room (`no-such-thing`); it is a traveler where the answer is `na`
 *   (`eliminate-na`), or one who is out already (`already-out`); it is a thing with no health (`no-health`).
 * - failed: the Game's answer is one this server does not build (`not-built`).
 * - applied: a traveler watches (`watches`) or leaves (`leaves`); a thing is gone (`gone`).
 */
const eliminate: EffectType = ({ target }, on) => {
  const thing = on.thing(target);
  const data = { who: thing?.name ?? called(target) };
  if (thing === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data };
  const about = { who: thing.id };
  if (thing.kind !== 'traveler') {
    if (typeof thing.values.health !== 'number') return { outcome: 'not-applicable', reason: 'no-health', data };
    on.held.things.delete(thing.id);
    return { outcome: 'applied', reason: 'gone', data, about };
  }
  const answer = on.core.eliminate;
  if (answer === 'na') return { outcome: 'not-applicable', reason: 'eliminate-na', data };
  if (thing.out === true) return { outcome: 'not-applicable', reason: 'already-out', data };
  if (answer === 'leave') return { outcome: 'applied', reason: 'leaves', data, about };
  if (answer !== 'spectate') return { outcome: 'failed', reason: 'not-built', data };
  thing.out = true;
  return { outcome: 'applied', reason: 'watches', data, about };
};

export default eliminate;
