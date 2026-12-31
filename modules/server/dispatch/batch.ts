import { isDeepStrictEqual } from 'node:util';
import type { Command } from '../../shared/commands';
import { travelerId } from '../../shared/ids';
import { setting } from '../config';
import { moverOf, stockAction } from '../items/stock';
import { read, writer } from '../metrics';
import type { Refusal, Room } from '../rooms';
import type { Traveler } from '../sessions';
import type { Input } from '../spines';
import { ofSpine, type Action, type Rule } from './action';
import { applied } from './apply';
import { context, type Context, type Seen } from './context';
import { answering } from './question';
import { decider, failed, type Recorded } from './records';
import { here, holding } from './table';

/** One batch as it ended: applied whole, or not at all and why. */
export interface Batched {
  refusal?: Refusal;
  records: Recorded[];
  /** The rules of it that answered twice and not the same, each by the name the log knows it by. */
  impure: string[];
}

/** How a batch is judged. */
export interface Judging {
  /** What its rules read: the Room as it is, or as it was when the tick began. */
  seen: Seen;
  /** Every rule is asked twice: a rule is pure, so the same context brings the same answer. */
  twice: boolean;
}

/** What rules read of a Room as it is now. */
export function seen(room: Room): Seen {
  return { state: room.state, rows: here(room).flatMap((id) => room.things.get(id) ?? []).map((row) => read(room.sheet, room.carried, row)) };
}

/**
 * What the rules of one unit read, asked for at each call: in a Room that judges at `tick-start`, the Room as it was
 * when the unit began, however far the unit has come; in any other, the Room as it is at the call.
 */
export function sight(room: Room): () => Seen {
  if (room.game.def?.room?.judge !== 'tick-start') return () => seen(room);
  const began = seen(room);
  return () => began;
}

/** A command that is not listed, because it would be refused now, and why it would. */
export type Hidden = Command & { reason: Refusal };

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

/** Whether a rule that is asked again answers what it answered. One that throws the second time does not. */
function again(rule: Rule, c: Context, given: unknown): boolean {
  try {
    return isDeepStrictEqual(answer(rule, c), given);
  } catch {
    return false;
  }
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

/** The legal targets of an action, as the Game declares them: the things of that id or kind, or the list its function gives. A function that throws gives none. */
function targets(declared: unknown, c: Context): { id: string; name: string }[] {
  try {
    const listed: unknown = typeof declared === 'function' ? (declared as Rule)(c) : c.world.things(String(declared));
    if (!Array.isArray(listed)) return [];
    return listed.flatMap((each: unknown) => {
      const { id, name } = (each ?? {}) as { id?: unknown; name?: unknown };
      return typeof id === 'string' && id !== '' && typeof name === 'string' ? [{ id, name }] : [];
    });
  } catch {
    return [];
  }
}

/** The Game's action of this name, where the Game has one. */
function actionOf(room: Room, name: string) {
  const actions = room.game.def?.actions ?? {};
  return Object.hasOwn(actions, name) ? actions[name] : undefined;
}

/** Whether this traveler uses the Game's own actions now: they play, in a Room that has not ended, and no spine holds them out of what runs. */
const acts = (room: Room, traveler: Traveler): boolean => room.outcome === undefined && room.present.get(traveler) === 'playing' && !room.spines.out(room, traveler);

/**
 * The gate: what an input is, as the actions it raises, or why it is refused. An answer to the traveler's open
 * question is that; a spine's input is what the spine says. Anything else is one of the Game's actions, taken from a
 * traveler who plays in a Room that has not ended and whom no spine holds out, while its `when` holds of what its rules read.
 */
export function gate(room: Room, input: Input, read: Seen): { actions: Action[] } | { refusal: Refusal } {
  const answer = answering(room, input);
  if (answer !== undefined) return { actions: [answer] };
  const spines = room.spines.handle(room, input);
  if (spines !== undefined) return { actions: spines.map((raised) => ofSpine(room, raised)) };
  const stock = stockAction(room, input);
  if (stock !== undefined) return { actions: [stock] };
  const action = actionOf(room, input.name);
  if (action === undefined || !acts(room, input.who)) return { refusal: { kind: 'no-such-command' } };
  const about = { who: travelerId(input.who.name), target: input.target, choice: input.choice };
  if (!holds(action.when, context(room, read, about))) {
    return { refusal: { kind: 'not-now', command: input.name, ...(action.refusal === undefined ? {} : { words: action.refusal }) } };
  }
  if (action.target !== undefined && !targets(action.target, context(room, read, about)).some(({ id }) => id === input.target)) return { refusal: { kind: 'not-now', command: input.name } };
  const raised = { name: input.name, who: input.who, data: { target: input.target, choice: input.choice } };
  return { actions: [{ name: input.name, about, raised, answers: [{ label: `actions.${input.name}`, rule: action.do as Rule }] }] };
}

/** Why a batch that failed is refused: what the effect that stopped it says. */
function refusalOf(stopped: Recorded, action: string): Refusal {
  const { effect, reason, data, words } = decider(stopped);
  if (reason === 'not-built') return { kind: 'effect-not-built', effect };
  if (reason === 'not-a-list' || reason === 'not-an-effect') return { kind: 'rule-broke', action, message: 'it returned what is no list of effects' };
  return { kind: 'effect', effect, data: { ...data, outcome: 'failed', reason }, ...(words === undefined ? {} : { words }) };
}

/**
 * One action as one batch. Judge: the spine's own behaviour and then each rule that answers the action, all given
 * the frozen context of what the judging lets them read. Apply: every effect in order, on a copy of what the Room
 * holds now. Commit: where no effect failed the copy becomes what the Room holds, and otherwise the Room is as it
 * was. Whatever is thrown on the way — a rule is the Game's code — refuses this batch, and nothing else ends with it.
 */
export function batch(room: Room, action: Action, { seen: read, twice }: Judging): Batched {
  const impure: string[] = [];
  try {
    const c = context(room, read, action.about);
    const lists = [
      { label: `own.${action.name}`, effects: room.spines.own(room, action.raised) as unknown },
      ...action.answers.map(({ label, rule, effects }) => {
        if (rule === undefined) return { label, effects };
        const given = answer(rule, c);
        if (twice && !again(rule, c, given)) impure.push(label);
        return { label, effects: given };
      }),
    ];

    const held = holding(room);
    if (action.closes !== undefined) held.asked.delete(action.closes);
    const ground = { held, items: moverOf(room), sheet: room.sheet, metrics: writer(room.sheet, setting(room.node, 'displayDecimals'), setting(room.node, 'scoreFraction') === 'kept'), declared: room.game.def?.state, here: new Set(here(room)), names: { who: c.who.name, target: c.target.name }, about: { who: c.who.id, target: c.target.id }, cues: room.game.def?.cues ?? {} };
    const records: Recorded[] = [];
    for (const { label, effects } of lists) {
      if (!records.some(failed)) records.push(...applied(effects, ground, label));
    }

    const stopped = records.find(failed);
    if (stopped !== undefined) return { refusal: refusalOf(stopped, action.name), records, impure };
    Object.assign(room, held);
    return { records, impure };
  } catch (thrown) {
    return { refusal: { kind: 'rule-broke', action: action.name, message: worded(thrown) }, records: [], impure };
  }
}

/**
 * The dry run: an input through the gate, each action it raises judged and applied as a batch, and then all of it
 * rolled back. It gives why the input would be refused, or nothing where it would be accepted. No follow-on runs: none
 * is part of the batch that causes it. Nothing interleaves with a unit, so the Room is what it was before.
 */
export function dryRun(room: Room, input: Input): Refusal | undefined {
  const before = { state: room.state, things: room.things, carried: room.carried, items: room.items, once: room.once, asked: room.asked, outcome: room.outcome, flow: room.flow };
  const reads = sight(room);
  try {
    const gated = gate(room, input, reads());
    if ('refusal' in gated) return gated.refusal;
    for (const action of gated.actions) {
      const { refusal } = batch(room, action, { seen: reads(), twice: false });
      if (refusal !== undefined) return refusal;
    }
    return undefined;
  } finally {
    Object.assign(room, before);
  }
}

/**
 * Why an action that takes a target is not possible now: with no legal target, that; and where the dry run refuses it
 * for every one of its targets, why it refuses the first. Nothing where the dry run accepts it for any of them: every
 * legal target stays an option then, and one the action is refused for is refused by name when it is sent.
 */
function unaimed(room: Room, traveler: Traveler, name: string, options: { id: string }[]): Refusal | undefined {
  let first: Refusal | undefined;
  for (const { id } of options) {
    const reason = dryRun(room, { name, who: traveler, target: id });
    if (reason === undefined) return undefined;
    first ??= reason;
  }
  return first ?? { kind: 'not-now', command: name };
}

/**
 * The Game's actions as commands, each by its key and, where it declares a target, with its legal targets as the options of one slot, for a traveler who plays in a Room that has not ended and whom no spine holds out: listed
 * where its dry run is accepted, and otherwise hidden, with why it would be refused.
 */
export function actions(room: Room, traveler: Traveler): { listed: Command[]; hidden: Hidden[] } {
  const listed: Command[] = [];
  const hidden: Hidden[] = [];
  if (!acts(room, traveler)) return { listed, hidden };
  for (const [name, action] of Object.entries(room.game.def?.actions ?? {})) {
    const options = action.target === undefined ? undefined : targets(action.target, context(room, seen(room), { who: travelerId(traveler.name) }));
    const command: Command = { name, label: name, slots: options === undefined ? [] : [{ slot: 'target', options }] };
    const reason = options === undefined ? dryRun(room, { name, who: traveler }) : (unaimed(room, traveler, name, options));
    if (reason === undefined) listed.push(command);
    else hidden.push({ ...command, reason });
  }
  return { listed, hidden };
}
