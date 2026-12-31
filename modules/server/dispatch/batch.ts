import { isDeepStrictEqual } from 'node:util';
import { asTyped, type Command } from '../../shared/commands';
import { travelerId } from '../../shared/ids';
import { setting } from '../config';
import { moverOf, stockAction } from '../items/stock';
import { aim, chain, usesOf, type Use } from '../items/use';
import { verbs } from '../items/verb';
import { read, writer } from '../metrics';
import type { Refusal, Room } from '../rooms';
import type { Traveler } from '../sessions';
import type { Input } from '../spines';
import { ofSpine, type Action, type Rule } from './action';
import { applied } from './apply';
import { context, targets, type Context, type Seen } from './context';
import { filled } from './fill';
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

/** The Game's action of this name, where the Game has one. */
function actionOf(room: Room, name: string) {
  const actions = room.game.def?.actions ?? {};
  return Object.hasOwn(actions, name) ? actions[name] : undefined;
}

/** Whether this traveler uses the Game's own actions now: they play, in a Room that has not ended, no spine holds them out of what runs, and they were not eliminated to watch. */
const acts = (room: Room, traveler: Traveler): boolean => room.outcome === undefined && room.present.get(traveler) === 'playing' && !room.spines.out(room, traveler) && room.things.get(travelerId(traveler.name))?.out !== true;

/** Why an input aimed at none of its action's legal targets is refused: as that, with what was sent as it is typed, in the Game's `messages.notATarget` where it has one. */
function aimless(room: Room, input: Input): Refusal {
  const typed = input.target === undefined ? undefined : asTyped(input.target);
  const own = room.game.def?.messages?.notATarget;
  return { kind: 'not-a-target', command: input.name, ...(typed === undefined ? {} : { target: typed }), ...(own === undefined ? {} : { words: filled(own, { who: input.who.name, target: typed ?? 'nothing' }) }) };
}

/** The use an input is, where it names a verb the server knows and an item: the sender's use of that item by that verb, or why there is none — they do not carry it, or it affords no such verb. Nothing where the input is no use. */
function useOf(room: Room, input: Input): Use | { refusal: Refusal } | undefined {
  if (input.item === undefined || !verbs.has(input.name)) return undefined;
  const carried = usesOf(room, input.who.name).filter(({ instance }) => instance.id === input.item);
  const own = room.game.def?.messages?.notHolding;
  if (carried.length === 0) return { refusal: { kind: 'not-holding', item: asTyped(input.item), ...(own === undefined ? {} : { words: filled(own, { who: input.who.name, target: '', item: asTyped(input.item) }) }) } };
  return carried.find(({ affordance }) => affordance.verb === input.name) ?? { refusal: { kind: 'cant-use', verb: input.name, item: carried[0]?.definition.name } };
}

/** Whether any effect of these applied, itself or inside a group that did. */
const any = (records: Recorded[]): boolean => records.some(({ outcome, group }) => outcome === 'applied' && (group === undefined || any(group)));

/**
 * A use through the chain of ARCHITECTURE.md 4.6, as the action its batch runs or why it is refused. Its meaning is
 * tried alone and rolled back: where an effect of it fails the use is refused for that, and where none would apply it
 * is refused as the chain says — and so nothing is spent. Otherwise the use is one batch: the verb's mechanics, then the meaning.
 */
function using(room: Room, traveler: Traveler, use: Use, target: string | undefined, read: Seen): { action: Action } | { refusal: Refusal } {
  const chained = chain(room, traveler, use, target, read);
  if ('refusal' in chained) return chained;
  const before = { state: room.state, things: room.things, broken: room.broken, carried: room.carried, items: room.items, once: room.once, asked: room.asked, outcome: room.outcome, flow: room.flow };
  try {
    const { refusal, records } = batch(room, chained.trial, { seen: read, twice: false });
    if (refusal !== undefined) return { refusal };
    return any(records) ? { action: chained.action } : { refusal: chained.otherwise };
  } finally {
    Object.assign(room, before);
  }
}

/**
 * The use an effect `use` queued, as its turn comes: the traveler of that name uses the item, by the verb named or the
 * first it affords, as if they chose to now — the action of its batch, through the chain on the Room as it is, or why
 * it is refused: one who carries the item no longer has no such use.
 */
export function used(room: Room, name: string, item: string, verb: string | undefined): { action: Action } | { refusal: Refusal } {
  const traveler = [...room.present.keys()].find((each) => each.name === name);
  const use = usesOf(room, name).find(({ instance, affordance }) => instance.id === item && (verb === undefined || affordance.verb === verb));
  if (traveler === undefined || use === undefined) return { refusal: { kind: 'cant-use', verb: verb ?? 'use', item } };
  return using(room, traveler, use, undefined, seen(room));
}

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
  const use = useOf(room, input);
  if (use !== undefined) {
    if ('refusal' in use) return use;
    const through = acts(room, input.who) ? using(room, input.who, use, input.target, read) : { refusal: { kind: 'no-such-command' } };
    return 'refusal' in through ? through : { actions: [through.action] };
  }
  const action = actionOf(room, input.name);
  if (action === undefined || !acts(room, input.who)) return { refusal: { kind: 'no-such-command' } };
  const about = { who: travelerId(input.who.name), target: input.target, choice: input.choice };
  if (!holds(action.when, context(room, read, about))) {
    return { refusal: { kind: 'not-now', command: input.name, ...(action.refusal === undefined ? {} : { words: action.refusal }) } };
  }
  if (action.target !== undefined && !targets(action.target, context(room, read, about)).some(({ id }) => id === input.target)) return { refusal: aimless(room, input) };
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
      ...action.answers.map(({ label, rule, effects, about }) => {
        if (rule === undefined) return { label, effects };
        const reads = about === undefined ? c : context(room, read, about);
        const given = answer(rule, reads);
        if (twice && !again(rule, reads, given)) impure.push(label);
        return { label, effects: given };
      }),
    ];

    const held = holding(room);
    if (action.closes !== undefined) held.asked.delete(action.closes);
    const ground = { held, items: moverOf(room), sheet: room.sheet, metrics: writer(room.sheet, setting(room.node, 'displayDecimals'), setting(room.node, 'scoreFraction') === 'kept'), declared: room.game.def?.state, here: new Set(here(room)), library: { items: room.library, ...room.shared }, names: { who: c.who.name, target: c.target.name, item: c.item.name }, about: { who: c.who.id, target: c.target.id }, cues: room.game.def?.cues ?? {}, core: { eliminate: room.game.answers?.eliminate.answer ?? 'na' } };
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
  const before = { state: room.state, things: room.things, broken: room.broken, carried: room.carried, items: room.items, once: room.once, asked: room.asked, outcome: room.outcome, flow: room.flow };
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
function unaimed(room: Room, traveler: Traveler, name: string, options: { id: string }[], item?: string): Refusal | undefined {
  let first: Refusal | undefined;
  for (const { id } of options) {
    const reason = dryRun(room, { name, who: traveler, target: id, ...(item === undefined ? {} : { item }) });
    if (reason === undefined) return undefined;
    first ??= reason;
  }
  return first ?? { kind: 'not-now', command: name };
}

/** What rules would read of a Room now were what a blow broke still in it: each broken thing as it was, after the things that are here. */
function unbroken(room: Room): Seen {
  const now = seen(room);
  return { ...now, rows: [...now.rows, ...[...room.broken.values()].map((row) => read(room.sheet, room.carried, row))] };
}

/** A slot of targets: its options, and as its `gone` what the same declaration names of what a blow broke — read over the Room with the broken put back — that is not here again. */
function aimedAt(room: Room, options: { id: string; name: string }[], declared: (read: Seen) => { id: string; name: string }[]): Command['slots'][number] {
  const gone = room.broken.size === 0 ? [] : declared(unbroken(room)).filter(({ id }) => room.broken.has(id) && !room.things.has(id) && !room.items.instances.has(id));
  return { slot: 'target', options, ...(gone.length === 0 ? {} : { gone }) };
}

/**
 * The Game's actions as commands, each by its key and, where it declares a target, with its legal targets as the options of one slot, for a traveler who plays in a Room that has not ended and whom no spine holds out: listed
 * where its dry run is accepted, and otherwise hidden, with why it would be refused. After them the item commands: what they carry crossed with what each use would do now — a verb, the item, and where the use takes an aim its legal
 * targets — listed where the dry run of the use applies an effect. A slot of targets knows what a blow took out of it: a legal target until it broke, named as an option is and refused by name.
 */
export function actions(room: Room, traveler: Traveler): { listed: Command[]; hidden: Hidden[] } {
  const listed: Command[] = [];
  const hidden: Hidden[] = [];
  if (!acts(room, traveler)) return { listed, hidden };
  for (const [name, action] of Object.entries(room.game.def?.actions ?? {})) {
    const legal = (read: Seen) => targets(action.target, context(room, read, { who: travelerId(traveler.name) }));
    const options = action.target === undefined ? undefined : legal(seen(room));
    const command: Command = { name, label: name, slots: options === undefined ? [] : [aimedAt(room, options, legal)] };
    const reason = options === undefined ? dryRun(room, { name, who: traveler }) : (unaimed(room, traveler, name, options));
    if (reason === undefined) listed.push(command);
    else hidden.push({ ...command, reason });
  }
  for (const use of usesOf(room, traveler.name)) {
    const { instance, definition, affordance } = use;
    const options = aim(room, seen(room), traveler, use);
    const item = { slot: 'item' as const, options: [{ id: instance.id, name: definition.name }] };
    const command: Command = { name: affordance.verb, label: affordance.verb, slots: options === undefined ? [item] : [item, aimedAt(room, options, (read) => aim(room, read, traveler, use) ?? [])] };
    const reason = options === undefined ? dryRun(room, { name: affordance.verb, who: traveler, item: instance.id }) : unaimed(room, traveler, affordance.verb, options, instance.id);
    if (reason === undefined) listed.push(command);
    else hidden.push({ ...command, reason });
  }
  return { listed, hidden };
}
