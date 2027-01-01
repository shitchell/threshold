import { travelerId } from '../../shared/ids';
import { due as ticking } from '../conditions';
import type { Room } from '../rooms';
import { ofIds, ofSpine, type Action } from './action';
import { used } from './batch';
import type { Recorded } from './records';
import { players, type Outcome, type Row } from './table';
import { AT_NO_HEALTH, holds, meets, type When } from './when';

/** What waits in a unit's queue: an action, or a use an effect `use` queued — who uses, the item, and the verb where one was named — which becomes an action as its turn comes. */
export type Queued = Action | { use: { who: string; item: string; verb?: string } };

/** The effects of a list that applied, with those of each group that applied in its place, in order. */
function applied(records: Recorded[]): Recorded[] {
  return records.flatMap((record) => (record.outcome !== 'applied' ? [] : record.group === undefined ? [record] : applied(record.group)));
}

/**
 * The triggers whose test has become true of a traveler who plays: each raises its action about them once, and not
 * again while the test stays true. Each raise is written into `log` as the effect `raise` of the rule `triggers.<n>`.
 */
export function triggered(room: Room, log: Recorded[], reason: 'became-true' | 'true-on-entry'): Action[] {
  const raised: Action[] = [];
  for (const row of players(room)) {
    const met = room.met.get(row.name) ?? new Set<number>();
    room.met.set(row.name, met);
    (room.game.def?.triggers ?? []).forEach(({ raise, ...test }, at) => {
      const now = meets(test, row);
      if (now && !met.has(at)) {
        log.push({ effect: 'raise', rule: `triggers.${at}`, outcome: 'applied', reason, data: { action: raise, who: row.name } });
        raised.push(ofIds(room, raise, { who: row.id }));
      }
      if (now) met.add(at);
      else met.delete(at);
    });
  }
  return raised;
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

/**
 * The trigger built in with vitality, checked on entry (ARCHITECTURE.md 4.4: once, if its test is already true): where
 * health matters in the Game and the one who has come in to play has none, `eliminate` is raised about them, as the
 * door warned. The raise is written into `log` as the effect `raise` of the rule `core.vitality`.
 */
export function arrived(room: Room, name: string, log: Recorded[]): Action[] {
  const { raise, ...test } = AT_NO_HEALTH;
  const row = room.sheet.vital ? players(room).find((each) => each.name === name) : undefined;
  if (row === undefined || !meets(test, row)) return [];
  log.push({ effect: 'raise', rule: 'core.vitality', outcome: 'applied', reason: 'true-on-entry', data: { action: raise, who: name } });
  return [puttingOut(room, row.id)];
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
  const triggers = triggered(room, log, 'became-true');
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
