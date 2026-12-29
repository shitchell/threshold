import type { Outcome } from '../../shared/view/blocks/result';
import type { Room } from '../rooms';
import type { Traveler } from '../sessions';

export type { Outcome };

/** What a thing holds for one metric. */
export type Value = number | boolean;

/** One thing of a Room, as the Room keeps it: what it is, and its value for each metric it has. */
export interface Row {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  values: Record<string, Value>;
  /** Where it is, once something has placed it: the id of a place, a zone, a cell or a thing. */
  at?: string;
  /** The marks that stay on it, in the order they were made. */
  marks?: { visual: string; tint?: string }[];
}

/** A yes-or-no question put to one traveler: its lines, and the effects that apply on yes. */
export interface Asked {
  say: string[];
  yes: unknown[];
}

/** Everything a batch may change: the Room's state, its things, the marks of what has applied once, the open questions, and how the Room ended. */
export interface Held {
  state: unknown;
  things: Map<string, Row>;
  once: Set<string>;
  /** The open question of each traveler who has one, by their id. */
  asked: Map<string, Asked>;
  /** How the Room ended, once it has. */
  outcome: Outcome | undefined;
}

/** A copy of everything a batch may change, for the batch to apply its effects on. */
export function holding(room: Room): Held {
  return structuredClone({ state: room.state, things: room.things, once: room.once, asked: room.asked, outcome: room.outcome });
}

/** What a metric reads as where nothing was written: a flag is down, a number is 0. */
export const unwritten = (kind: string): Value => (kind === 'flag' ? false : 0);

/** A traveler takes a seat: from then on the Room keeps a thing for them, with each metric the Game declares at its start. */
export function seat(room: Room, traveler: Traveler): void {
  if (room.things.has(traveler.name)) return;
  const starts = Object.entries(room.game.def?.metrics ?? {}).map(([name, { kind, opts }]) => [name, opts.start ?? unwritten(kind)]);
  room.things.set(traveler.name, { id: traveler.name, kind: 'traveler', name: traveler.name, values: Object.fromEntries(starts) as Record<string, Value> });
}

/** The ids of the things that are in the Room now: its travelers who play, in seat order, then every thing that is no traveler. */
export function here(room: Room): string[] {
  const playing = [...room.present].flatMap(([traveler, presence]) => (presence === 'playing' && room.things.has(traveler.name) ? [traveler.name] : []));
  return [...playing, ...[...room.things.values()].flatMap((row) => (row.kind === 'traveler' ? [] : [row.id]))];
}

/** The travelers who play in the Room now, in seat order, each as the Room keeps them. */
export function players(room: Room): Row[] {
  return here(room).flatMap((id) => room.things.get(id) ?? []).filter((row) => row.kind === 'traveler');
}
