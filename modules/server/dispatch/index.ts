import { setting } from '../config';
import type { Refusal, Room } from '../rooms';
import type { Input } from '../spines';
import type { Store } from '../store';
import { batch, gate } from './batch';
import { decider, type Recorded } from './records';

export { actions, status } from './batch';
export type { Recorded } from './records';
export { seat, type Row } from './table';

/** One unit as it ended, as the Room's log keeps it. */
export interface Unit {
  /** The Room's count of committed units once this one had ended. */
  rev: number;
  who: string;
  action: string;
  accepted: boolean;
  /** Why it was refused. */
  refusal?: Refusal;
  /** How each effect ended, in the order they were applied. */
  records: Recorded[];
}

/** One input that waits its turn in a Room's queue, and who is told how its unit ended. */
export interface Waiting {
  input: Input;
  ended(unit: Unit): void;
}

/** The Rooms that are running a unit now. */
const running = new WeakSet<Room>();

/**
 * Intake: an input joins its Room's queue, and the Room runs one unit at a time, each to its end, in the order they
 * arrived. So an input that arrives while a unit runs waits for it.
 */
export function intake(room: Room, input: Input, store: Store, ended: Waiting['ended']): void {
  room.queue.push({ input, ended });
  if (running.has(room)) return;
  running.add(room);
  try {
    for (let next = room.queue.shift(); next !== undefined; next = room.queue.shift()) next.ended(unit(room, next.input, store));
  } finally {
    running.delete(room);
  }
}

/**
 * One unit: an input through the gate, then each action it raises as a batch of its own, all in one store
 * transaction. A unit that committed a batch moves the Room's `rev` by one and keeps what the Room now holds; every
 * unit that ran a batch or was refused is kept in the Room's log, the last `effectLogUnits` of them.
 */
function unit(room: Room, input: Input, store: Store): Unit {
  return store.transaction((tx) => {
    const gated = gate(room, input);
    const batches = 'refusal' in gated ? [{ refusal: gated.refusal, records: [] }] : gated.raised.map((action) => batch(room, action, gated.rule));
    const refusal = batches.find((each) => each.refusal !== undefined)?.refusal;

    if (batches.some((each) => each.refusal === undefined)) {
      room.rev += 1;
      tx.set(`room/${room.code}/state`, room.state);
      for (const [id, { values }] of room.things) tx.set(`room/${room.code}/thing/${id}`, values);
    }
    const ended: Unit = { rev: room.rev, who: input.who.name, action: input.name, accepted: refusal === undefined, ...(refusal === undefined ? {} : { refusal }), records: batches.flatMap((each) => each.records) };
    if (batches.length > 0) {
      room.log.push(ended);
      room.log.splice(0, Math.max(0, room.log.length - setting(room.node, 'effectLogUnits')));
    }
    return ended;
  });
}

/**
 * What one traveler is told of a unit: an event for each effect of a unit that was accepted, in order, with how it
 * ended. An effect that holds a group stands for the effects of its group where the group applied, and otherwise
 * for the one that stopped it. Of a refused unit nothing is told: nothing applied.
 */
export function events(unit: Unit, traveler: string) {
  if (!unit.accepted) return [];
  const told = (records: Recorded[]): Recorded[] => records.flatMap((record) => (record.group === undefined ? [record] : record.outcome === 'applied' ? told(record.group) : [decider(record)]));
  return told(unit.records)
    .filter(({ only }) => only === undefined || only === traveler)
    .map(({ effect, outcome, reason, data, words, only }) => ({
      rev: unit.rev,
      kind: effect,
      audience: only === undefined ? ('room' as const) : ('you' as const),
      data: { ...data, outcome, reason },
      ...(words === undefined ? {} : { words }),
    }));
}
