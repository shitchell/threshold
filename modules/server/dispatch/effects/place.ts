import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `place`: a traveler or a thing is put at a place, a zone, a cell or another thing, named by its id.
 * - not applicable: the thing is not in this Room (`no-such-thing`).
 * - failed: where it is put is no id (`not-a-place`).
 * - applied: otherwise (`placed`).
 */
const place: EffectType = ({ thing, at }, on) => {
  const placed = on.thing(thing);
  if (placed === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { thing: called(thing) } };
  if (typeof at !== 'string' || at === '') return { outcome: 'failed', reason: 'not-a-place', data: { thing: placed.name } };
  placed.at = at;
  return { outcome: 'applied', reason: 'placed', data: { thing: placed.name, at } };
};

export default place;
