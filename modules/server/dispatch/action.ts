import { travelerId, travelerOf } from '../../shared/ids';
import type { Room } from '../rooms';
import type { Raised } from '../spines';
import type { About, Context } from './context';
import type { Recorded } from './records';

/** A rule of a Game: the frozen context in, and out a list of effects, or for a `when` yes or no. */
export type Rule = (c: Context) => unknown;

/** One list of effects of a batch, under the name the log knows it by: as data, or as the rule that returns it. */
export interface Answer {
  label: string;
  rule?: Rule;
  effects?: unknown;
  /** What its rule reads the action as being about, where that is not what the whole action is about: one conferral of a use has its own amount. */
  about?: About;
}

/** One action as a batch runs it: what it is about, how a spine knows it, and what answers it after the spine's own behaviour, in order. */
export interface Action {
  name: string;
  about: About;
  raised: Raised;
  answers: Answer[];
  /** The id of the traveler whose open question this action answers, and so closes. */
  closes?: string;
  /** The effect of this unit whose result raised it, where an elimination did: each record of its batch says so. */
  after?: Recorded;
  /** It is the Room's own end, of `core.resolve`. */
  ends?: true;
}

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
const number = (value: unknown) => (typeof value === 'number' ? value : undefined);

/**
 * The rules of one `on` that answer an action: its rule, or from its table the rules under the id and then the kind
 * of the thing the action happened to — its target, or with no target whoever it is about.
 */
function rulesOf(on: Record<string, unknown>, label: string, room: Room, name: string, about: About): Answer[] {
  const entry = Object.hasOwn(on, name) ? on[name] : undefined;
  if (typeof entry === 'function') return [{ label: `${label}.${name}`, rule: entry as Rule }];
  if (typeof entry !== 'object' || entry === null) return [];
  const thing = room.things.get(about.target ?? '') ?? room.things.get(about.who ?? '');
  const keys = thing === undefined ? [] : [...new Set([thing.id, thing.kind])];
  return keys.flatMap((key) => (Object.hasOwn(entry, key) ? [{ label: `${label}.${name}.${key}`, rule: (entry as Record<string, Rule>)[key] as Rule }] : []));
}

/** The rules that answer an action: those of what runs now in the spine's flow — a step's own `on` — and then the Game's `on` (ARCH 2, item 15). */
function onRules(room: Room, name: string, about: About): Answer[] {
  const running = room.spines.now(room, travelerOf(about.who)).on;
  return [...(running === undefined ? [] : rulesOf(running.rules, running.label, room, name, about)), ...rulesOf(room.game.def?.on ?? {}, 'on', room, name, about)];
}

/** An action a spine raised, with what the Game's `on` adds to it. */
export function ofSpine(room: Room, raised: Raised): Action {
  const about = { who: raised.who === undefined ? undefined : travelerId(raised.who.name), target: text(raised.data?.target), choice: text(raised.data?.choice), amount: number(raised.data?.amount) };
  return { name: raised.name, about, raised, answers: onRules(room, raised.name, about) };
}

/** An action that an effect, a trigger or the Room itself raised, about things named by their ids, with what the Game's `on` adds to it. */
export function ofIds(room: Room, name: string, given: { who?: unknown; target?: unknown; amount?: unknown }): Action {
  const about = { who: text(given.who), target: text(given.target), amount: number(given.amount) };
  const who = [...room.present.keys()].find((traveler) => traveler.name === travelerOf(about.who));
  return { name, about, raised: { name, ...(who === undefined ? {} : { who }), data: { target: about.target, amount: about.amount } }, answers: onRules(room, name, about) };
}
