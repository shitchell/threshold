import { called } from '../../../shared/ids';
import { keyOf } from '../../conditions/carried';
import type { EffectType } from '../apply';

/**
 * `afflict`: a traveler is given a condition of the library, which they carry from Room to Room; it acts only where
 * the policy chain says so. One they hold already starts anew: it has all its ticks again.
 * - not applicable: the thing is not in this Room (`no-such-thing`), or is no traveler (`not-a-traveler`).
 * - failed: the library has no condition of that id (`no-such-condition`).
 * - applied: they hold it now (`afflicted`), or held it and it starts anew (`renewed`).
 */
const afflict: EffectType = ({ target, condition }, on) => {
  const thing = on.thing(target);
  const id = String(condition);
  const definition = on.library.conditions.get(id);
  const data = { who: thing?.name ?? called(target), condition: definition?.name ?? id, id };
  if (thing === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data };
  const carried = on.held.carried.get(thing.name);
  if (thing.kind !== 'traveler' || carried === undefined) return { outcome: 'not-applicable', reason: 'not-a-traveler', data };
  if (definition === undefined) return { outcome: 'failed', reason: 'no-such-condition', data };
  const held = Object.hasOwn(carried, keyOf(id));
  carried[keyOf(id)] = definition.duration ?? true;
  return { outcome: 'applied', reason: held ? 'renewed' : 'afflicted', data };
};

export default afflict;
