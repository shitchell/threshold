import { travelerOf } from '../../shared/ids';
import { setting } from '../config';
import type { Refusal, Room } from '../rooms';
import type { Input, Raised } from '../spines';
import type { Store, Transaction } from '../store';
import { ofSpine, type Action } from './action';
import { batch, gate, seen, sight, type Batched } from './batch';
import type { Seen } from './context';
import { already, due, entered, followOns, type Queued } from './follow';
import { decider, failed, type Recorded } from './records';
import { players } from './table';

export { actions, type Hidden } from './batch';
export { answered, answers, question } from './question';
export type { Recorded } from './records';
export { seat, type Asked, type Outcome, type Row } from './table';

/**
 * One action of a unit as it ended, with every follow-on it caused, as the Room's log keeps it: an input, or what the
 * world raised. Where a Room judges by arrival it is the whole unit; a unit of a Room that judges at `tick-start` is
 * as many of these as its tick had actions, all of one `rev`.
 */
export interface Unit {
  /** The Room's count of committed units once its unit had ended. */
  rev: number;
  who: string;
  action: string;
  accepted: boolean;
  /** Why it was refused. */
  refusal?: Refusal;
  /** How each effect ended, in the order they were applied: those of the action, then those of each follow-on. */
  records: Recorded[];
  /** Its rules that answered twice and not the same, where every rule is asked twice (`strictRules`). */
  impure?: string[];
  /** An action of it that a spine raised releases the Room's sealed changes. */
  releases?: true;
}

/** One input that waits its turn in a Room's queue, and who is told how its unit ended. */
export interface Waiting {
  input: Input;
  /**
   * Where the input is the Room's own to act on — a traveler's entry, which is the joining; a lobby's `start`; a
   * `rematch` — what the Room does about it: it is the unit's action — the Game has none for it — and it gives how it
   * is undone. The triggers whose tests are true already then are judged once what it raises has run, and raise.
   */
  entry?: (tx: Transaction) => () => void;
  /**
   * What the Room's own action raises once it is done, each an action of the same unit, in order: `enter` about who
   * came in to play, `start` where play begins, `exit` about who is leaving.
   */
  raises?: () => Raised[];
  /**
   * Where what the Room's own action raises is refused, the action is taken back too: a `start` or a `rematch` that
   * is refused did not happen, and can be said again. A joining is not so: whatever its rules do, the traveler is in,
   * and the triggers whose tests are true of them already raise all the same (the setting `triggersWhenEnterRefused`).
   */
  revocable?: true;
  ended(unit: Unit): void;
}

/** One action of a unit before it has run: whose it is, what the gate makes of it, and who is told how it ended. */
interface Part {
  who: string;
  action: string;
  entry?: Waiting['entry'];
  revocable?: true;
  ended?: Waiting['ended'];
  gated(read: Seen): { actions: Action[] } | { refusal: Refusal };
}

/** One action of a unit as it runs: what it and its follow-ons have recorded so far. */
interface Run {
  part: Part;
  refusal?: Refusal;
  records: Recorded[];
  impure: string[];
  /** How many batches ran for it. */
  ran: number;
  /** How many of its records the log keeps where the unit runs away. */
  shown: number;
  /** A batch of it that applied releases the Room's sealed changes. */
  releases: boolean;
}

/** The Rooms that are running a unit now. */
const running = new WeakSet<Room>();
/** How many ticks each Room has held. */
const ticks = new WeakMap<Room, number>();

/** An input joins its Room's queue, behind what waits there already, and waits: for the unit that runs, or for the Room's tick. */
export function wait(room: Room, input: Input, ended: Waiting['ended'], entry?: Waiting['entry'], raises?: Waiting['raises'], revocable = false): void {
  room.queue.push({ input, ended, ...(entry === undefined ? {} : { entry }), ...(raises === undefined ? {} : { raises }), ...(revocable ? { revocable: true as const } : {}) });
}

/**
 * Intake: an input joins its Room's queue, and the Room runs what waits at once, one unit at a time, each to its end.
 * So an input that arrives while a unit runs waits for it.
 */
export function intake(room: Room, input: Input, store: Store, ended: Waiting['ended'], entry?: Waiting['entry'], raises?: Waiting['raises'], revocable = false): void {
  wait(room, input, ended, entry, raises, revocable);
  if (!running.has(room)) run(room, store, []);
}

/**
 * One tick of a Room, held between units: what waits in its queue runs, and then what the world raised in the tick, in
 * the seat order of whom each is about, starting one seat further on each tick; what is about nobody seated runs
 * last. Gives how each ended, in the order they ran.
 */
export function tick(room: Room, store: Store, world: Raised[] = []): Unit[] {
  const held = ticks.get(room) ?? 0;
  ticks.set(room, held + 1);
  const seats = players(room).map((row) => row.name);
  const turn = (raised: Raised) => {
    const seat = seats.indexOf(raised.who?.name ?? '');
    return seat < 0 ? seats.length : (seat - (held % seats.length) + seats.length) % seats.length;
  };
  return run(room, store, [...world].sort((a, b) => turn(a) - turn(b)));
}

/**
 * Runs what waits in a Room, the inputs in the order they arrived and then what the world raised: in a Room that
 * judges at `tick-start` as one unit, and otherwise each as a unit of its own. What arrives meanwhile runs after, the
 * same way. Each input's sender is told how it ended, once its unit has.
 */
function run(room: Room, store: Store, world: Raised[]): Unit[] {
  const whole = room.game.def?.room?.judge === 'tick-start';
  const ended: Unit[] = [];
  let raised: Part[] = world.map((each) => ({ who: each.who?.name ?? '', action: each.name, gated: () => ({ actions: [ofSpine(room, each)] }) }));
  running.add(room);
  try {
    do {
      const waiting: Part[] = room.queue.splice(0).map(({ input, entry, raises, revocable, ended: told }) => ({
        who: input.who.name,
        action: input.name,
        ended: told,
        ...(revocable === true ? { revocable } : {}),
        ...(entry === undefined ? { gated: (read: Seen) => gate(room, input, read) } : { entry, gated: () => ({ actions: (raises?.() ?? []).map((each) => ofSpine(room, each)) }) }),
      }));
      const parts = [...waiting, ...raised];
      raised = [];
      for (const group of whole ? [parts] : parts.map((part) => [part])) {
        if (group.length === 0) continue;
        const units = unit(room, group, store);
        ended.push(...units.map((each) => each.unit));
        for (const each of units) each.part.ended?.(each.unit);
      }
    } while (room.queue.length > 0);
  } finally {
    running.delete(room);
  }
  return ended;
}

/** The records of a batch as its unit keeps them: where a spine raised the action sealed, each says whom the action is about; where an effect of the unit raised it by putting someone out, each says which effect. */
function marked(action: Action, records: Recorded[]): Recorded[] {
  const { who } = action.about;
  const marks = { ...(action.raised.sealed === true && who !== undefined ? { sealed: travelerOf(who) ?? who } : {}), ...(action.after === undefined ? {} : { after: action.after }) };
  if (Object.keys(marks).length === 0) return records;
  const mark = (record: Recorded): Recorded => ({ ...record, ...marks, ...(record.group === undefined ? {} : { group: record.group.map(mark) }) });
  return records.map(mark);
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
 * One unit, in one store transaction. First each of its actions in order: an input through the gate and each action
 * it raises as a batch of its own — or, of an entry, the joining — judged by what the Room's `judge` lets its rules
 * read: the Room as it is, or as it was when the unit began. Where the action is the Room's own and stands, the
 * triggers whose tests were true already when it began are judged once what it raises has run (ARCHITECTURE.md 4.2:
 * "`on.enter` runs, triggers are checked"), the one built in with vitality among them: at a `start` or a `rematch` as
 * the setting `noHealthWhenPlayBegins` says, and, where what a joining raises was refused, as the setting
 * `triggersWhenEnterRefused` says — what they raise then is kept as an action of its own, after the refused one, and
 * told as one; a trigger that is passed over is met all the same, and raises when its test next becomes true. Then
 * every follow-on those cause, first come first
 * served, each a batch of its own against the Room as it then is — a use that an effect queued is taken through its chain only then, and one that is refused runs no batch. A follow-on that fails is undone alone. An action
 * that is refused is undone alone too, with what it queued — and with the Room's own action that raised it, where that
 * is a `start` or a `rematch` — and whatever else the unit holds stands. One follow-on
 * more than `followOnBudget` refuses the whole unit: then the Room is as it was before the unit, who entered is where
 * they were, and of each action the log keeps its own effects and those of the unit's first follow-on, which show the
 * circle. A unit that kept a batch moves the Room's `rev` by one and keeps what the Room now holds; every action that
 * ran a batch or was refused is kept in the Room's log, the last `effectLogUnits` of them.
 */
function unit(room: Room, parts: Part[], store: Store): { part: Part; unit: Unit }[] {
  return store.transaction((tx) => {
    const holds = () => ({ state: room.state, things: room.things, broken: room.broken, carried: room.carried, items: room.items, once: room.once, asked: room.asked, outcome: room.outcome, flow: room.flow, met: new Map([...room.met].map(([id, met]) => [id, new Set(met)])) });
    const before = holds();
    const reads = sight(room);
    const twice = setting(room.node, 'strictRules');
    const runs: Run[] = parts.map((part) => ({ part, records: [], impure: [], ran: 0, shown: 0, releases: false }));
    const queue: { action: Queued; own: Run }[] = [];
    const unjoins: (() => void)[] = [];
    const follow = (own: Run, cause: Action, ended: Recorded[], act = false) => {
      const waiting = queue.map(({ action }) => action);
      queue.push(...followOns(room, cause, ended, own.records, waiting, act).map((action) => ({ action, own })));
    };

    for (const own of [...runs]) {
      const unjoin = own.part.entry?.(tx);
      if (unjoin !== undefined) unjoins.unshift(unjoin);
      const was = holds();
      const queued = queue.length;
      const gated = own.part.gated(reads());
      if ('refusal' in gated) {
        own.refusal = gated.refusal;
        continue;
      }
      const vital = own.part.revocable !== true || setting(room.node, 'noHealthWhenPlayBegins') === 'eliminate';
      const pending = unjoin === undefined ? [] : already(room, vital);
      let stands = unjoin !== undefined;
      for (const action of gated.actions) {
        const ended = batch(room, action, { seen: reads(), twice });
        own.ran += 1;
        const kept = marked(action, ended.records);
        own.records.push(...kept);
        own.impure.push(...ended.impure);
        if (ended.refusal !== undefined) {
          own.refusal = ended.refusal;
          Object.assign(room, was);
          queue.length = queued;
          if (unjoin !== undefined && own.part.revocable === true) {
            unjoin();
            unjoins.shift();
            stands = false;
          }
          break;
        }
        own.releases ||= action.raised.releases === true;
        follow(own, action, kept, own.part.entry === undefined && own.part.ended !== undefined);
      }
      if (!stands) continue;
      const raises: Recorded[] = [];
      const raised = entered(room, pending, raises);
      if (raised.length === 0 || (own.refusal !== undefined && setting(room.node, 'triggersWhenEnterRefused') !== 'checked')) continue;
      const into: Run = own.refusal === undefined ? own : { part: own.part, records: [], impure: [], ran: 0, shown: 0, releases: false };
      if (into !== own) runs.push(into);
      into.records.push(...raises);
      queue.push(...raised.map((action) => ({ action, own: into })));
    }

    const budget = setting(room.node, 'followOnBudget');
    let runaway = false;
    for (let followed = 0, next = queue.shift(); next !== undefined; followed += 1, next = queue.shift()) {
      if (followed < 2) for (const each of runs) each.shown = each.records.length;
      if (followed >= budget) {
        runaway = true;
        break;
      }
      const { own } = next;
      const turn = due(room, next.action);
      if ('failed' in turn) {
        own.records.push(turn.failed);
        continue;
      }
      const { action } = turn;
      const ended = batch(room, action, { seen: seen(room), twice });
      own.ran += 1;
      own.impure.push(...ended.impure);
      if (ended.refusal === undefined) {
        const kept = marked(action, ended.records);
        own.records.push(...kept);
        own.releases ||= action.raised.releases === true;
        follow(own, action, kept);
      } else own.records.push(...alone(ended, action));
    }

    if (runaway) {
      Object.assign(room, before);
      for (const unjoin of unjoins) unjoin();
      for (const each of runs.filter(({ refusal }) => refusal === undefined)) {
        each.refusal = { kind: 'runaway', budget };
        each.records.length = Math.min(each.records.length, each.shown);
      }
    } else if (runs.some(({ refusal, ran }) => refusal === undefined && ran > 0)) {
      room.rev += 1;
      tx.set(`room/${room.code}/state`, room.state);
      for (const id of before.things.keys()) if (!room.things.has(id)) tx.delete(`room/${room.code}/thing/${id}`);
      for (const [id, { values }] of room.things) tx.set(`room/${room.code}/thing/${id}`, values);
    }

    return runs.map(({ part, refusal, records, impure, ran, releases }) => {
      const ended: Unit = {
        rev: room.rev,
        who: part.who,
        action: part.action,
        accepted: refusal === undefined,
        ...(refusal === undefined ? {} : { refusal }),
        records,
        ...(impure.length === 0 ? {} : { impure: [...new Set(impure)] }),
        ...(releases ? { releases: true as const } : {}),
      };
      if (refusal !== undefined || ran > 0) {
        room.log.push(ended);
        room.log.splice(0, Math.max(0, room.log.length - setting(room.node, 'effectLogUnits')));
      }
      return { part, unit: ended };
    });
  });
}

/**
 * What is told of a unit, to whoever may be told it (`surfaces` decides who): each effect of a unit that was accepted,
 * in order, with how it ended. An effect that holds a group stands for the effects of its group where the group
 * applied, and otherwise for the one that stopped it. Of a follow-on that failed, only who acted is told, and only of
 * what stopped it. Of a refused unit nothing is told: nothing applied.
 */
export function told(unit: Unit): Recorded[] {
  if (!unit.accepted) return [];
  const each = (records: Recorded[]): Recorded[] =>
    records.flatMap((record) => {
      if (record.undone) return [];
      if (failed(record)) return [{ ...decider(record), only: unit.who }];
      return record.group === undefined ? [record] : record.outcome === 'applied' ? each(record.group) : [decider(record)];
    });
  return each(unit.records);
}
