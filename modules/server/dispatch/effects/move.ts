import { insideOf, inventoryOf } from '../../items';
import type { EffectType } from '../apply';

/**
 * `move`: an item goes from one thing that holds it to another: a traveler holds in their inventory, an item in itself
 * where its definition makes it a container.
 * - not applicable: no such item is in this Room (`no-such-item`).
 * - failed: `from` does not hold it (`not-held`); `to` is no container (`not-a-container`), is the item itself or
 *   inside it (`into-itself`), does not accept it (`not-accepted`) or has no room for it (`does-not-fit`).
 * - applied: otherwise (`moved`).
 */
const move: EffectType = ({ item, from, to }, on) => {
  const container = (id: unknown): string | undefined => {
    const thing = on.thing(id);
    if (thing?.kind === 'traveler') return inventoryOf(thing.name);
    return typeof id === 'string' && on.held.items.instances.has(id) ? insideOf(id) : undefined;
  };
  return on.items.move(on.held.items, String(item), container(from), container(to));
};

export default move;
