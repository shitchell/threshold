import type { Room } from '../rooms';
import type { Traveler } from '../sessions';

/** What a thing holds for one metric. */
export type Value = number | boolean;

/** One thing of a Room, as the Room keeps it: what it is, and its value for each metric it has. */
export interface Row {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  values: Record<string, Value>;
}

/** Everything a batch may change: the Room's state, its things, and the marks of what has applied once. */
export interface Held {
  state: unknown;
  things: Map<string, Row>;
  once: Set<string>;
}

/** What a metric reads as where nothing was written: a flag is down, a number is 0. */
export const unwritten = (kind: string): Value => (kind === 'flag' ? false : 0);

/** A traveler takes a seat: from then on the Room keeps a thing for them, with each metric the Game declares at its start. */
export function seat(room: Room, traveler: Traveler): void {
  if (room.things.has(traveler.name)) return;
  const starts = Object.entries(room.game.def?.metrics ?? {}).map(([name, { kind, opts }]) => [name, opts.start ?? unwritten(kind)]);
  room.things.set(traveler.name, { id: traveler.name, kind: 'traveler', name: traveler.name, values: Object.fromEntries(starts) as Record<string, Value> });
}

/** The ids of the things that are in the Room now: its travelers who play. */
export function here(room: Room): string[] {
  return [...room.present].flatMap(([traveler, presence]) => (presence === 'playing' && room.things.has(traveler.name) ? [traveler.name] : []));
}
