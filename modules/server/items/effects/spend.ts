import { called } from '../../../shared/ids';
import type { EffectType } from '../../dispatch/apply';
import { insideOf, inventoryOf } from '..';
import { verbs } from '../verb';

/**
 * `spend`: the mechanics of one use, which its verb owns: what the use does to the one real instance its user carries.
 * With it the meanings that hold once are spent for that user: `marks` names each.
 * - not applicable: its user does not carry the item (`not-carried`).
 * - failed: the server knows no such verb (`no-such-verb`); the verb's mechanics cannot use it as it is — a pistol
 *   with no round loaded is `empty`.
 * - applied: the Game waives the cost of this use, and nothing of the item is spent (`free`); the verb spends nothing
 *   (`kept`); the instance is used up, and what it held is where it was (`used-up`); otherwise its state is what the
 *   verb left, and `changed` names each number of it that moved (`spent`).
 */
const spend: EffectType = ({ who, item, verb, free, marks }, on) => {
  const user = String(who);
  const instance = on.held.items.instances.get(String(item));
  if (instance === undefined || instance.in !== inventoryOf(user)) return { outcome: 'not-applicable', reason: 'not-carried', data: { who: user, item: called(item) } };
  const told = { who: user, item: instance.id, name: on.library.items.get(instance.type)?.name ?? instance.type, verb: String(verb) };
  const mechanics = verbs.get(told.verb);
  if (mechanics === undefined) return { outcome: 'failed', reason: 'no-such-verb', data: told };
  for (const mark of Array.isArray(marks) ? marks : []) on.held.once.add(String(mark));
  if (free === true) return { outcome: 'applied', reason: 'free', data: told };

  const spent = mechanics.spend(instance.state);
  if ('refused' in spent) return { outcome: 'failed', reason: spent.refused, data: told };
  if ('kept' in spent) return { outcome: 'applied', reason: 'kept', data: told };
  if ('usedUp' in spent) {
    for (const held of on.held.items.instances.values()) if (held.in === insideOf(instance.id)) held.in = instance.in;
    on.held.items.instances.delete(instance.id);
    return { outcome: 'applied', reason: 'used-up', data: told };
  }
  const changed = Object.entries(spent.state).flatMap(([key, to]) => {
    const from = instance.state[key];
    return typeof to === 'number' && typeof from === 'number' && to !== from ? [{ key, from, to }] : [];
  });
  instance.state = spent.state;
  return { outcome: 'applied', reason: 'spent', data: { ...told, changed } };
};

export default spend;
