import type { Room } from '../rooms';
import { ofIds, ofSpine, type Action } from './action';
import { used } from './batch';
import type { Recorded } from './records';
import { players, type Outcome, type Row } from './table';
import { holds, meets, type When } from './when';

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

/**
 * What a batch that committed queues, in order: each `raise` of its list; each `use` of it, as the use its traveler would have sent — one that is refused is written into `log` as the `use` that failed, and queues nothing; each trigger whose test it made true; the
 * spine's reactions; and the Room's own end, unless that waits in the queue already.
 */
export function followOns(room: Room, cause: Action, ended: Recorded[], log: Recorded[], queue: readonly Action[]): Action[] {
  const done = applied(ended);
  const raises = done.filter(({ effect }) => effect === 'raise').map(({ data, about }) => ofIds(room, String(data.action), { amount: data.amount, ...about }));
  const uses = done.filter(({ effect }) => effect === 'use').flatMap(({ data }) => {
    const use = used(room, String(data.who), String(data.item), typeof data.verb === 'string' ? data.verb : undefined);
    if ('actions' in use) return use.actions;
    const { kind, words, ...why } = use.refusal;
    log.push({ effect: 'use', rule: 'fx.use', outcome: 'failed', reason: kind, data: { ...why, who: data.who }, ...(typeof words === 'string' ? { words } : {}) });
    return [];
  });
  const triggers = triggered(room, log, 'became-true');
  const reactions = room.spines.after(room, { action: cause.raised, applied: done.map(({ effect, data }) => ({ ...data, effect })) }).map((raised) => ofSpine(room, raised));
  return [...raises, ...uses, ...triggers, ...reactions, ...(queue.some(({ ends }) => ends) ? [] : resolving(room))];
}
