import { called, travelerOf } from '../../../shared/ids';
import { inventoryOf } from '../../items';
import type { EffectType } from '../apply';

/**
 * `use`: a traveler uses an item they carry as if they had chosen to: the use is queued, to run once this batch has
 * committed as their own would — the verb's mechanics, then its meaning here — and to be refused as their own would
 * be. It changes nothing itself. With no verb it is the first the item affords.
 * - not applicable: who uses is no traveler in this Room (`no-such-thing`); they do not carry the item (`not-carried`).
 * - applied: otherwise (`queued`).
 */
const use: EffectType = ({ who, item, verb }, on) => {
  const user = on.thing(who);
  if (user === undefined || user.kind !== 'traveler') return { outcome: 'not-applicable', reason: 'no-such-thing', data: { who: called(who) } };
  const instance = on.held.items.instances.get(String(item));
  if (instance === undefined || instance.in !== inventoryOf(user.name)) return { outcome: 'not-applicable', reason: 'not-carried', data: { who: user.name, item: called(item) } };
  return { outcome: 'applied', reason: 'queued', data: { who: travelerOf(user.id) ?? user.name, item: instance.id, ...(typeof verb === 'string' ? { verb } : {}) } };
};

export default use;
