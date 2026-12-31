import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `take`: a traveler picks up a thing that lies in the world, or in a container that lies there: the core `acquire` answer.
 * - not applicable: who takes is not in this Room (`no-such-thing`); the thing lies there no longer (`not-lying-here`);
 *   the Game's answer to `acquire` is `na` (`acquire-na`).
 * - failed: who takes is no traveler (`not-a-traveler`); they are at the Realm's cap on what one traveler takes out of
 *   one Game's stock in a day, and the item stays (`mint-cap`); their inventory has no room for it (`does-not-fit`).
 * - applied: otherwise (`taken`).
 */
const take: EffectType = ({ who, thing }, on) => {
  const taker = on.thing(who);
  if (taker === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { who: called(who) } };
  if (taker.kind !== 'traveler') return { outcome: 'failed', reason: 'not-a-traveler', data: { who: taker.name } };
  return on.items.take(on.held.items, taker.name, String(thing));
};

export default take;
