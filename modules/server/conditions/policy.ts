import { read, type Node } from '../node';
import type { Room } from '../rooms';
import { carriedOf } from './carried';

/** What a Game honours a condition with: the action that ends it here, how fast its clock runs here, and what each tick confers, in the Game's units. */
export interface Options {
  endsOn?: string;
  pace?: string;
  confers?: Record<string, number>;
}

/**
 * The one policy chain (`v0:D41`): whether a condition acts in a Game, and with which options. The Game's declaration
 * decides first — `true` or options: it acts; `false`: it is refused, whatever the Realm says. Else the Realm's
 * `conditions.<id>`, read at the node: `on` makes it act. Else it is dormant: nothing is given back. A later binding
 * level is one more link here.
 */
export function acts(game: { def?: { conditions?: Readonly<Record<string, unknown>> | undefined } | undefined }, at: Node, condition: string): Options | undefined {
  const declared = game.def?.conditions ?? {};
  const said = Object.hasOwn(declared, condition) ? declared[condition] : undefined;
  if (said === false) return undefined;
  if (said === true) return {};
  if (typeof said === 'object' && said !== null) return said;
  return read(at, `conditions.${condition}`) === 'on' ? {} : undefined;
}

/** The conditions line of a traveler's status: each condition they carry by its name, whether it acts in this Room, and the ticks that remain of it. Nothing, where they carry none. */
export function line(room: Room, name: string): { name: string; value: boolean; held: { name: string; acts: boolean; left?: number }[] } | undefined {
  const held = carriedOf(room.carried.get(name)).map(({ id, left }) => ({ name: room.shared.conditions.get(id)?.name ?? id, acts: acts(room.game, room.node, id) !== undefined, ...(typeof left === 'number' ? { left } : {}) }));
  return held.length === 0 ? undefined : { name: 'conditions', value: true, held };
}
