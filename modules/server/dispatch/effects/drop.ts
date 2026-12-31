import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `drop`: a traveler leaves an item they carry where they stand; with no item, all they carry.
 * - not applicable: who drops is no traveler of this Room (`no-such-traveler`); they do not carry the item
 *   (`not-carried`); no item is named and they carry nothing (`nothing-carried`).
 * - applied: otherwise (`dropped`).
 */
const drop: EffectType = ({ who, item }, on) => {
  const holder = on.thing(who);
  if (holder?.kind !== 'traveler') return { outcome: 'not-applicable', reason: 'no-such-traveler', data: { who: holder?.name ?? called(who) } };
  return on.items.drop(on.held.items, holder.name, item === undefined ? undefined : String(item), holder.at);
};

export default drop;
