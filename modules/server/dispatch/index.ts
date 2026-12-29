import { setting } from '../config';
import type { Refusal, Room } from '../rooms';
import type { Input } from '../spines';
import type { Store, Transaction } from '../store';
import type { Action } from './action';
import { batch, gate, type Batched } from './batch';
import { followOns, triggered } from './follow';
import { decider, failed, type Recorded } from './records';

export { actions, status } from './batch';
export { answered, answers, question } from './question';
export type { Recorded } from './records';
export { seat, type Asked, type Outcome, type Row } from './table';

/** One unit as it ended, as the Room's log keeps it. */
export interface Unit {
  /** The Room's count of committed units once this one had ended. */
  rev: number;
  who: string;
  action: string;
  accepted: boolean;
  /** Why it was refused. */
  refusal?: Refusal;
  /** How each effect ended, in the order they were applied: those of the action, then those of each follow-on. */
  records: Recorded[];
}

/** One input that waits its turn in a Room's queue, and who is told how its unit ended. */
export interface Waiting {
  input: Input;
  /**
   * Where the input is a traveler's entry, the joining: it is the unit's action — the Game has none for it — and it
   * gives how it is undone. After it, the triggers whose tests are true of them already raise.
   */
  entry?: (tx: Transaction) => () => void;
  ended(unit: Unit): void;
}

/** The Rooms that are running a unit now. */
const running = new WeakSet<Room>();

/**
 * Intake: an input joins its Room's queue, and the Room runs one unit at a time, each to its end, in the order they
 * arrived. So an input that arrives while a unit runs waits for it.
 */
export function intake(room: Room, input: Input, store: Store, ended: Waiting['ended'], entry?: Waiting['entry']): void {
  room.queue.push({ input, ended, ...(entry === undefined ? {} : { entry }) });
  if (running.has(room)) return;
  running.add(room);
  try {
    for (let next = room.queue.shift(); next !== undefined; next = room.queue.shift()) next.ended(unit(room, next, store));
  } finally {
    running.delete(room);
  }
}

/**
 * A follow-on that failed, as its unit keeps it: what applied before it stopped is undone with it, and the effect
 * that stopped it stands as failed. Where no effect with words of its own stopped it — its rule broke — the `raise`
 * that brought it is what failed, and says why.
 */
function alone({ refusal, records }: Batched, action: Action): Recorded[] {
  const { kind, ...carried } = refusal ?? { kind: '' };
  const spoken = kind === 'effect';
  const kept = records.map((record) => (spoken && failed(record) ? record : { ...record, undone: true as const }));
  return spoken ? kept : [...kept, { effect: 'raise', rule: `on.${action.name}`, outcome: 'failed', reason: kind, data: { ...carried, action: action.name } }];
}

/**
 * One unit, in one store transaction: an input through the gate, each action it raises as a batch of its own — or,
 * of an entry, the joining — and then every follow-on those cause, first come first served, each a batch of its own
 * against the Room as it then is. A follow-on that fails is undone alone. An action of the input that is refused
 * refuses the unit, and so does one follow-on more than `followOnBudget`: then the Room is as it was before the unit,
 * who entered is where they were, and of a unit that ran away the log keeps the effects of its action and of its
 * first follow-on, which show the circle. A unit that kept a batch moves the Room's `rev` by one and keeps what the
 * Room now holds; every unit that ran a batch or was refused is kept in the Room's log, the last `effectLogUnits` of
 * them.
 */
function unit(room: Room, { input, entry }: Waiting, store: Store): Unit {
  return store.transaction((tx) => {
    const unjoin = entry?.(tx);
    const before = { state: room.state, things: room.things, once: room.once, asked: room.asked, outcome: room.outcome, met: new Map([...room.met].map(([id, met]) => [id, new Set(met)])) };
    const gated = entry === undefined ? gate(room, input) : { actions: [] };
    const records: Recorded[] = [];
    const queue: Action[] = [];
    let refusal = 'refusal' in gated ? gated.refusal : undefined;
    let ran = 0;
    /** How many records the log keeps of a unit that runs away: those of its action and of its first follow-on. */
    let shown = 0;

    if (!('refusal' in gated)) {
      if (entry !== undefined) queue.push(...triggered(room, records, 'true-on-entry'));
      for (const action of gated.actions) {
        if (refusal !== undefined) break;
        const ended = batch(room, action);
        ran += 1;
        records.push(...ended.records);
        refusal = ended.refusal;
        if (refusal === undefined) queue.push(...followOns(room, action, ended.records, records, queue));
      }
      const budget = setting(room.node, 'followOnBudget');
      for (let followed = 0, next = queue.shift(); refusal === undefined && next !== undefined; followed += 1, next = queue.shift()) {
        if (followed < 2) shown = records.length;
        if (followed >= budget) {
          refusal = { kind: 'runaway', budget };
          records.length = Math.min(records.length, shown);
          break;
        }
        const ended = batch(room, next);
        ran += 1;
        if (ended.refusal === undefined) {
          records.push(...ended.records);
          queue.push(...followOns(room, next, ended.records, records, queue));
        } else records.push(...alone(ended, next));
      }
    }

    if (refusal !== undefined) {
      Object.assign(room, before);
      unjoin?.();
    } else if (ran > 0) {
      room.rev += 1;
      tx.set(`room/${room.code}/state`, room.state);
      for (const id of before.things.keys()) if (!room.things.has(id)) tx.delete(`room/${room.code}/thing/${id}`);
      for (const [id, { values }] of room.things) tx.set(`room/${room.code}/thing/${id}`, values);
    }
    const ended: Unit = { rev: room.rev, who: input.who.name, action: input.name, accepted: refusal === undefined, ...(refusal === undefined ? {} : { refusal }), records };
    if (refusal !== undefined || ran > 0) {
      room.log.push(ended);
      room.log.splice(0, Math.max(0, room.log.length - setting(room.node, 'effectLogUnits')));
    }
    return ended;
  });
}

/**
 * What one traveler is told of a unit: an event for each effect of a unit that was accepted, in order, with how it
 * ended. An effect that holds a group stands for the effects of its group where the group applied, and otherwise
 * for the one that stopped it. Of a follow-on that failed, only who acted is told, and only of what stopped it. Of a
 * refused unit nothing is told: nothing applied.
 */
export function events(unit: Unit, traveler: string) {
  if (!unit.accepted) return [];
  const told = (records: Recorded[]): Recorded[] =>
    records.flatMap((record) => {
      if (record.undone) return [];
      if (failed(record)) return [{ ...decider(record), only: unit.who }];
      return record.group === undefined ? [record] : record.outcome === 'applied' ? told(record.group) : [decider(record)];
    });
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
