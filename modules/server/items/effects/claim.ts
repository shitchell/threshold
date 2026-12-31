import type { EffectType } from '../../dispatch/apply';

/**
 * `claim`: a traveler takes out of their mailbox an item that waits there.
 * - failed: it is not in their mailbox (`not-in-mailbox`); their inventory has no room for it (`does-not-fit`).
 * - applied: otherwise (`claimed`).
 */
const claim: EffectType = ({ who, item }, on) => ({ ...on.items.claim(on.held.items, String(who), String(item)), only: String(who) });

export default claim;
