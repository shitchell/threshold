import type { Command } from '../../shared/commands';
import type { Block } from '../../shared/view';
import type { Refusal, Room } from '../rooms';
import type { Traveler } from '../sessions';
import type { Input, Raised } from '../spines';
import { applied } from './apply';
import { context, type About, type Context } from './context';
import { roomMetrics } from './metrics';
import { decider, failed, type Recorded } from './records';
import { here } from './table';

/** A rule of a Game: the frozen context in, and out a list of effects, or for a `when` yes or no. */
type Rule = (c: Context) => unknown;

/** One batch as it ended: applied whole, or not at all and why. */
export interface Batched {
  refusal?: Refusal;
  records: Recorded[];
}

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

function contextOf(room: Room, about: About): Context {
  return context(room, here(room).flatMap((id) => room.things.get(id) ?? []), about);
}

/** Takes what every promise in an answer comes to, so that a rejection is left to nobody: the answer itself, or a place of a list or of an effect in it. */
function dropped(given: unknown, seen = new Set<unknown>()): void {
  if (typeof given !== 'object' || given === null || ArrayBuffer.isView(given) || seen.has(given)) return;
  seen.add(given);
  if (given instanceof Promise) given.catch(() => undefined);
  else Object.values(given).forEach((each) => dropped(each, seen));
}

/**
 * What a rule answers, at once. A promise has answered nothing a batch can use, as the whole answer or anywhere in
 * it, and what it comes to is dropped here, so that its rejection ends nothing.
 */
function answer(rule: Rule, c: Context): unknown {
  const given = rule(c);
  dropped(given);
  return given;
}

/** What a rule threw, as a text. It is the Game's and may be anything, a thing that no text can be made of too. */
function worded(thrown: unknown): string {
  try {
    return String(thrown instanceof Error ? thrown.message : thrown);
  } catch {
    return 'it threw a thing that has no words';
  }
}

/** Whether a `when` holds. One that throws does not. */
function holds(when: unknown, c: Context): boolean {
  if (when === undefined) return true;
  try {
    return answer(when as Rule, c) === true;
  } catch {
    return false;
  }
}

/** The Game's action of this name, where the Game has one. */
function actionOf(room: Room, name: string) {
  const actions = room.game.def?.actions ?? {};
  return Object.hasOwn(actions, name) ? actions[name] : undefined;
}

/**
 * The gate: what an input is, as the actions it raises, or why it is refused. A spine's input is what the spine says.
 * Anything else is one of the Game's actions, taken from a traveler who plays, while its `when` holds.
 */
export function gate(room: Room, input: Input): { raised: Raised[]; rule?: Rule } | { refusal: Refusal } {
  const spines = room.spines.handle(room, input);
  if (spines !== undefined) return { raised: spines };
  const action = actionOf(room, input.name);
  if (action === undefined || room.present.get(input.who) !== 'playing') return { refusal: { kind: 'no-such-command' } };
  if (!holds(action.when, contextOf(room, { who: input.who.name }))) {
    return { refusal: { kind: 'not-now', command: input.name, ...(action.refusal === undefined ? {} : { words: action.refusal }) } };
  }
  return { raised: [{ name: input.name, who: input.who, data: { target: input.target, choice: input.choice } }], rule: action.do as Rule };
}

/** Why a batch that failed is refused: what the effect that stopped it says. */
function refusalOf(stopped: Recorded, action: string): Refusal {
  const { effect, reason, data, words } = decider(stopped);
  if (reason === 'not-built') return { kind: 'effect-not-built', effect };
  if (reason === 'not-a-list' || reason === 'not-an-effect') return { kind: 'rule-broke', action, message: 'it returned what is no list of effects' };
  return { kind: 'effect', effect, data: { ...data, outcome: 'failed', reason }, ...(words === undefined ? {} : { words }) };
}

/**
 * One action as one batch. Judge: the spine's own behaviour and then the Game's rule, both given the frozen context
 * of the Room as it is. Apply: every effect in order, on a copy of what the Room holds. Commit: where no effect
 * failed the copy becomes what the Room holds, and otherwise the Room is as it was. Whatever is thrown on the way —
 * a rule is the Game's code — refuses this batch, and nothing else ends with it.
 */
export function batch(room: Room, action: Raised, rule: Rule | undefined): Batched {
  try {
    const c = contextOf(room, { who: action.who?.name, target: text(action.data?.target), choice: text(action.data?.choice) });
    const own = room.spines.own(room, action);
    const ruled = rule === undefined ? undefined : answer(rule, c);

    const held = structuredClone({ state: room.state, things: room.things, once: room.once });
    const ground = { held, metrics: roomMetrics(room.game.def?.metrics), declared: room.game.def?.state, here: new Set(here(room)), names: { who: c.who.name, target: c.target.name }, about: { who: c.who.id, target: c.target.id } };
    const records = applied(own, ground, `own.${action.name}`);
    if (rule !== undefined && !records.some(failed)) records.push(...applied(ruled, ground, `actions.${action.name}`));

    const stopped = records.find(failed);
    if (stopped !== undefined) return { refusal: refusalOf(stopped, action.name), records };
    room.state = held.state;
    room.things = held.things;
    room.once = held.once;
    return { records };
  } catch (thrown) {
    return { refusal: { kind: 'rule-broke', action: action.name, message: worded(thrown) }, records: [] };
  }
}

/** The Game's actions as commands, each by its key: those a traveler who plays may take now, because its `when` holds. */
export function actions(room: Room, traveler: Traveler): Command[] {
  if (room.present.get(traveler) !== 'playing') return [];
  const c = contextOf(room, { who: traveler.name });
  return Object.entries(room.game.def?.actions ?? {}).flatMap(([name, action]) => (holds(action.when, c) ? [{ name, label: name, slots: [] }] : []));
}

/** The block of a traveler's own values in this Room: each metric the Game declares, and `score` once something has written it. */
export function status(room: Room, traveler: Traveler): Block[] {
  const values = Object.entries((room.present.get(traveler) === 'playing' ? room.things.get(traveler.name)?.values : undefined) ?? {});
  return values.length === 0 ? [] : [{ kind: 'status', values: values.map(([name, value]) => ({ name, value })) }];
}
