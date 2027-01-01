import { travelerId } from '../../shared/ids';
import { due as ticking } from '../conditions';
import type { Room } from '../rooms';
import { ofIds, ofSpine, type Action } from './action';
import { used } from './batch';
import type { Recorded } from './records';
import { players, type Outcome, type Row } from './table';
import { AT_NO_HEALTH, holds, meets, type Test, type When } from './when';

/** What waits in a unit's queue: an action, or a use an effect `use` queued — who uses, the item, and the verb where one was named — which becomes an action as its turn comes. */
export type Queued = Action | { use: { who: string; item: string; verb?: string } };

/** The effects of a list that applied, with those of each group that applied in its place, in order. */
function applied(records: Recorded[]): Recorded[] {
  return records.flatMap((record) => (record.outcome !== 'applied' ? [] : record.group === undefined ? [record] : applied(record.group)));
}

/** The place of the trigger built in with vitality among the triggers a Room has met of a traveler: the Game's own stand there by their place in its list. */
const BUILT_IN = -1;

/** One trigger of a Room as it is judged: its place among those the Room has met, the rule the log names it by, its test, and the action it raises about a thing. */
interface Trigger {
  at: number;
  rule: string;
  test: Test;
  raise: string;
  action(id: string): Action;
}

/** A trigger whose test was true of one who plays, by their name, when something of the Room's own began: it waits for what that raises to have run. */
export interface Pending {
  name: string;
  trigger: Trigger;
}

/** The triggers of a Room: the Game's own, in the order it lists them, and then, where health matters, the one built in with vitality (ARCHITECTURE.md 4.4: health at most 0 raises `eliminate`). */
function triggersOf(room: Room): Trigger[] {
  const own = (room.game.def?.triggers ?? []).map(({ raise, ...test }, at): Trigger => ({ at, rule: `triggers.${at}`, test, raise, action: (id) => ofIds(room, raise, { who: id }) }));
  const { raise, ...test } = AT_NO_HEALTH;
  return room.sheet.vital ? [...own, { at: BUILT_IN, rule: 'core.vitality', test, raise, action: (id) => puttingOut(room, id) }] : own;
}

/** Which triggers a Room has met of one who plays: those whose test is true of them and that do not raise again while it stays true. */
function metOf(room: Room, name: string): Set<number> {
  const met = room.met.get(name) ?? new Set<number>();
  room.met.set(name, met);
  return met;
}

/**
 * The triggers whose test has become true of a traveler who plays: each raises its action about them once, and not
 * again while the test stays true. Each raise is written into `log` as the effect `raise` of the rule `triggers.<n>`.
 * The one built in with vitality is met here and not raised: `fallen` raises it, about each thing a write brought to
 * no health.
 */
function triggered(room: Room, log: Recorded[]): Action[] {
  const raised: Action[] = [];
  for (const row of players(room)) {
    const met = metOf(room, row.name);
    for (const { at, rule, test, raise, action } of triggersOf(room)) {
      const now = meets(test, row);
      if (now && !met.has(at) && at !== BUILT_IN) {
        log.push({ effect: 'raise', rule, outcome: 'applied', reason: 'became-true', data: { action: raise, who: row.name } });
        raised.push(action(row.id));
      }
      if (now) met.add(at);
      else met.delete(at);
    }
  }
  return raised;
}

/**
 * The triggers whose test is true already of one who plays, as something of the Room's own begins — an entry, a
 * `start`, a `rematch`, an `exit` — and that the Room has not met of them (ARCHITECTURE.md 4.4: checked once, if the
 * test is already true). Each is met from here on, so nothing else raises it, and waits for `entered`. Where `vital`
 * is not so, the one built in with vitality is met and does not wait: nothing is raised by it.
 */
export function already(room: Room, vital: boolean): Pending[] {
  const pending: Pending[] = [];
  for (const row of players(room)) {
    const met = metOf(room, row.name);
    for (const trigger of triggersOf(room)) {
      if (met.has(trigger.at) || !meets(trigger.test, row)) continue;
      met.add(trigger.at);
      if (vital || trigger.at !== BUILT_IN) pending.push({ name: row.name, trigger });
    }
  }
  return pending;
}

/**
 * What was true already, judged once what the Room's own action raised has run (ARCHITECTURE.md 4.2: "`on.enter`
 * runs, triggers are checked"): each trigger that waited and whose test is still true of its traveler raises its
 * action about them, and is met — also where the caller passes over what this gives. Each raise is written into
 * `log` as the effect `raise` of the trigger's rule — `triggers.<n>`, or `core.vitality` for the one built in,
 * whose action puts them out as the door warned.
 */
export function entered(room: Room, pending: Pending[], log: Recorded[]): Action[] {
  const rows = players(room);
  return pending.flatMap(({ name, trigger }) => {
    const row = rows.find((each) => each.name === name);
    if (row === undefined || !meets(trigger.test, row)) return [];
    metOf(room, name).add(trigger.at);
    log.push({ effect: 'raise', rule: trigger.rule, outcome: 'applied', reason: 'true-on-entry', data: { action: trigger.raise, who: name } });
    return [trigger.action(row.id)];
  });
}

/** The outcome of a predicate where the Game names none: whoever met `anyone` wins, and all are ranked by score; of the other two, everyone wins. */
function stock(when: When, travelers: Row[]): Outcome {
  if (!('anyone' in when)) return { winners: 'everyone' };
  const score = (row: Row) => (typeof row.values.score === 'number' ? row.values.score : 0);
  const met = travelers.filter((row) => meets(when.anyone, row)).map((row) => row.id);
  const ranks = [...travelers].sort((a, b) => score(b) - score(a)).map((row) => row.id);
  return { ...(met.length === 1 ? { winner: met[0] } : { winners: met }), ranks };
}

/** The Room's own end, where `core.resolve` is a predicate that holds now and the Room has not ended: one action, whose own effect resolves it. */
function resolving(room: Room): Action[] {
  const resolve = room.game.def?.core?.resolve;
  const travelers = players(room);
  if (room.outcome !== undefined || typeof resolve !== 'object' || !holds(resolve.when, travelers)) return [];
  const action = ofIds(room, 'resolve', {});
  const effects = [{ effect: 'resolve', outcome: { ...stock(resolve.when, travelers), ...resolve.outcome } }];
  return [{ ...action, ends: true, answers: [{ label: 'core.resolve', effects }, ...action.answers] }];
}

/** `eliminate` about a thing whose health is gone: the action's own effect puts it out, as the Game's answer says, and `on.eliminate` adds to it. */
function puttingOut(room: Room, id: string): Action {
  const action = ofIds(room, 'eliminate', { who: id });
  return { ...action, answers: [{ label: 'core.eliminate', effects: [{ effect: 'eliminate', target: id }] }, ...action.answers] };
}

/**
 * Health at most zero raises `eliminate` (ARCHITECTURE.md 4.8), about each thing a write of this list brought there: a
 * traveler where health matters in the Game, a thing that has health of its own. The action's own effect puts them out, as the Game's answer says, and `on.eliminate` adds to it.
 * The action keeps which write raised it: what a seal holds back of that write, `surfaces` holds back of this.
 */
function fallen(room: Room, done: Recorded[]): Action[] {
  return done.flatMap((write) => {
    const { effect, data, about } = write;
    const health = effect === 'hurt' || ((effect === 'add' || effect === 'set') && data.metric === 'health' && room.sheet.vital);
    if (!health || typeof data.to !== 'number' || data.to > 0 || (typeof data.from === 'number' && data.from <= 0)) return [];
    const id = about?.who ?? travelerId(String(data.who));
    if (!room.things.has(id)) return [];
    return [{ ...puttingOut(room, id), after: write }];
  });
}

/** An `eliminate` that a rule returned is the moment as well: where the Game's `on.eliminate` answers it, that is raised about whom it put out, and keeps which effect raised it. */
function putOut(room: Room, done: Recorded[]): Action[] {
  return done.flatMap((put) => {
    if (put.effect !== 'eliminate' || put.rule === 'core.eliminate') return [];
    const action = ofIds(room, 'eliminate', { who: put.about?.who });
    return action.answers.length === 0 ? [] : [{ ...action, after: put }];
  });
}

/**
 * What a batch that committed queues, in order: each `raise` of its list; each `use` of it, to be judged as its turn comes; each trigger whose test it made true; `eliminate` about each thing whose health it brought to none; what the conditions that act here do about it — a tick, where `act` says the batch was a traveler's own act or it began a round, or their end; the
 * spine's reactions; and the Room's own end, unless that waits in the queue already.
 */
export function followOns(room: Room, cause: Action, ended: Recorded[], log: Recorded[], queue: readonly Queued[], act = false): Queued[] {
  const done = applied(ended);
  const raises = done.filter(({ effect }) => effect === 'raise').map(({ data, about }) => ofIds(room, String(data.action), { amount: data.amount, ...about }));
  const uses = done.filter(({ effect }) => effect === 'use').map(({ data }): Queued => ({ use: { who: String(data.who), item: String(data.item), ...(typeof data.verb === 'string' ? { verb: data.verb } : {}) } }));
  const triggers = triggered(room, log);
  const reactions = room.spines.after(room, { action: cause.raised, applied: done.map(({ effect, data }) => ({ ...data, effect })) }).map((raised) => ofSpine(room, raised));
  const conditions = ticking(room, cause, done, act && !cause.answers.some(({ label }) => label.startsWith('stock.')));
  return [...raises, ...uses, ...triggers, ...fallen(room, done), ...putOut(room, done), ...conditions, ...reactions, ...(queue.some((each) => 'ends' in each && each.ends) ? [] : resolving(room))];
}

/**
 * A follow-on as its turn comes (ARCHITECTURE.md 4.3: judged against the Room as it is at that moment). An action is
 * itself. A use is taken through the chain of 4.6 now — `refuse`, its aim, each meaning that is not spent, the trial —
 * as the use its traveler would send: the action of its batch, or, refused, the `use` that failed, for the log.
 */
export function due(room: Room, queued: Queued): { action: Action } | { failed: Recorded } {
  if (!('use' in queued)) return { action: queued };
  const { who, item, verb } = queued.use;
  const use = used(room, who, item, verb);
  if ('action' in use) return use;
  const { kind, words, ...why } = use.refusal;
  return { failed: { effect: 'use', rule: 'fx.use', outcome: 'failed', reason: kind, data: { ...why, who }, ...(typeof words === 'string' ? { words } : {}) } };
}
