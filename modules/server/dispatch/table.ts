import { travelerId } from '../../shared/ids';
import type { Outcome } from '../../shared/view/blocks/result';
import type { Items } from '../items';
import { made, read, type Carried, type Value } from '../metrics';
import type { Room } from '../rooms';
import type { Traveler } from '../sessions';

export type { Outcome, Value };

/** One thing of a Room, as the Room keeps it: what it is, and its value for each metric that lives in the Room. */
export interface Row {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  values: Record<string, Value>;
  /** Where it is, once something has placed it: the id of a place, a zone, a cell or a thing. */
  at?: string;
  /** The material it is made of, where it is made of one: a poll's card is. */
  of?: string;
  /** The marks that stay on it, in the order they were made. */
  marks?: { visual: string; tint?: string }[];
  /** A traveler who was eliminated where the Game's answer is `spectate`: they keep their seat and watch, and use no action of the Game until the Room plays again. */
  out?: true;
}

/** A yes-or-no question put to one traveler: its lines, and the effects that apply on yes. */
export interface Asked {
  say: string[];
  yes: unknown[];
}

/** Everything a batch may change: the Room's state, its things, what a blow broke of them, what each traveler here carries, the items it holds, the marks of what has applied once, the open questions, how the Room ended, and its spines' flow. */
export interface Held {
  state: unknown;
  things: Map<string, Row>;
  /** What a blow took out of the Room, by id, each as it was: a thing of the Room, or an item that lay in its world, as the thing a rule read it as. It is known until the things it lay among are laid anew. */
  broken: Map<string, Row>;
  /** What each traveler who is here carries, by their name: their values of the metrics that live on the traveler. */
  carried: Carried;
  /** The items the Room holds: what lies in its world, and what each traveler who is here holds. */
  items: Items;
  once: Set<string>;
  /** The open question of each traveler who has one, by their name. */
  asked: Map<string, Asked>;
  /** How the Room ended, once it has. */
  outcome: Outcome | undefined;
  /** What the Room's spines keep of their flow, by the spine's name. */
  flow: Record<string, unknown>;
}

/** A copy of everything a batch may change, for the batch to apply its effects on. */
export function holding(room: Room): Held {
  return structuredClone({ state: room.state, things: room.things, broken: room.broken, carried: room.carried, items: room.items, once: room.once, asked: room.asked, outcome: room.outcome, flow: room.flow });
}

/**
 * A traveler takes a seat. Of the metrics they carry, each one the Game uses and they have none of is made, at its
 * start, in a record of its own: the one they came with is left as it was. From their first seat on the Room keeps a
 * thing for them, under the id made of their name, with each metric that lives in the Room at its start.
 */
export function seat(room: Room, traveler: Traveler): void {
  room.carried.set(traveler.name, { ...made(room.sheet, 'traveler'), ...room.carried.get(traveler.name) });
  const id = travelerId(traveler.name);
  if (room.things.has(id)) return;
  room.things.set(id, { id, kind: 'traveler', name: traveler.name, values: made(room.sheet, 'room') });
}

/** The ids of the things that are in the Room now: its travelers who play, in seat order, then every thing that is no traveler. */
export function here(room: Room): string[] {
  const playing = [...room.present].flatMap(([traveler, presence]) => (presence === 'playing' && room.things.has(travelerId(traveler.name)) ? [travelerId(traveler.name)] : []));
  return [...playing, ...[...room.things.values()].flatMap((row) => (row.kind === 'traveler' ? [] : [row.id]))];
}

/** The travelers who play in the Room now, in seat order, each as the Game reads them: what the Room keeps for them, and what they carry. */
export function players(room: Room): Row[] {
  return here(room).flatMap((id) => room.things.get(id) ?? []).filter((row) => row.kind === 'traveler').map((row) => read(room.sheet, room.carried, row));
}
