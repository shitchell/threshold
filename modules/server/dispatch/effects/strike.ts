import { called } from '../../../shared/ids';
import { insideOf, rootOf, WORLD } from '../../items';
import { DEFAULT_MATERIAL } from '../../items/shared';
import type { EffectType } from '../apply';
import { filled } from '../fill';

/**
 * `strike`: a blow on a thing, whose material decides (`v0:D43`): the library's material of that name states whether
 * the blow breaks it and the line it prints. A thing of the Room is of the material it was laid of, else of its
 * piece's; an item that lies in the world is of its definition's; and a material the library does not hold is the
 * default. What breaks is out of the Room for good — a real item is used up, and what it held lies where it lay —
 * and the Room keeps what it was among what a blow broke, so that its name still names it and nothing else.
 * - not applicable: the thing is not in this Room, or is carried (`no-such-thing`); it is a traveler, whom a blow
 *   hurts or leaves alone and never breaks (`a-traveler`); the library holds no material for it (`no-material`).
 * - applied: it broke (`broke`), or it stands (`stood`).
 */
const strike: EffectType = ({ target, by }, on) => {
  const row = on.thing(target);
  const lying = on.held.items.instances.get(String(target));
  const instance = lying !== undefined && rootOf(on.held.items, lying) === WORLD ? lying : undefined;
  if (row === undefined && instance === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { target: called(target) } };
  if (row?.kind === 'traveler') return { outcome: 'not-applicable', reason: 'a-traveler', data: { target: row.name } };

  const definition = instance === undefined ? undefined : on.library.items.get(instance.type);
  const name = row?.name ?? definition?.name ?? instance?.type ?? '';
  const named = row === undefined ? definition?.material : (row.of ?? on.library.pieces.get(row.kind)?.material);
  const of = named !== undefined && on.library.materials.has(named) ? named : DEFAULT_MATERIAL;
  const material = on.library.materials.get(of);
  if (material === undefined) return { outcome: 'not-applicable', reason: 'no-material', data: { target: name } };

  if (material.breaks && row !== undefined) {
    on.held.things.delete(row.id);
    on.held.broken.set(row.id, row);
  }
  if (material.breaks && instance !== undefined) {
    on.held.broken.set(instance.id, { id: instance.id, kind: instance.type, name, values: {} });
    for (const held of on.held.items.instances.values()) if (held.in === insideOf(instance.id)) held.in = instance.in;
    on.held.items.instances.delete(instance.id);
  }
  return { outcome: 'applied', reason: material.breaks ? 'broke' : 'stood', data: { target: name, material: of, line: filled(material.line, { ...on.names, target: name }), ...(typeof by === 'number' ? { by } : {}) } };
};

export default strike;
