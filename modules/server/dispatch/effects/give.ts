import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `give`: the one real item goes to a traveler; what does not fit their inventory waits in their mailbox.
 * - not applicable: who is given it is no traveler of this Room (`no-such-traveler`); no such item is in this Room
 *   (`no-such-item`); they hold it already (`already-theirs`).
 * - failed: another traveler holds it (`held-by-another`); it is the Room's stock, a give counts (`mintCapCounts`), and
 *   they are at the Realm's cap on what one traveler has out of one Game's stock in a day, so the item stays (`mint-cap`).
 * - applied: into their inventory (`given`), or into their mailbox (`mailed`).
 */
const give: EffectType = ({ to, item }, on) => {
  const given = on.thing(to);
  if (given?.kind !== 'traveler') return { outcome: 'not-applicable', reason: 'no-such-traveler', data: { to: given?.name ?? called(to) } };
  return on.items.give(on.held.items, given.name, String(item));
};

export default give;
