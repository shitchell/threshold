import type { EffectType } from '../../dispatch/apply';
import { mailboxOf } from '..';

/**
 * `mailbox`: a traveler reads what waits for them. It is theirs alone to be told.
 * - applied: always (`listed`).
 */
const mailbox: EffectType = ({ who }, on) => ({ outcome: 'applied', reason: 'listed', data: { items: on.items.listed(on.held.items, mailboxOf(String(who))) }, only: String(who) });

export default mailbox;
