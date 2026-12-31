import type { EffectType } from '../../dispatch/apply';
import { inventoryOf } from '..';

/**
 * `inventory`: a traveler reads what they carry. It is theirs alone to be told.
 * - applied: always (`listed`).
 */
const inventory: EffectType = ({ who }, on) => ({ outcome: 'applied', reason: 'listed', data: { items: on.items.listed(on.held.items, inventoryOf(String(who))) }, only: String(who) });

export default inventory;
