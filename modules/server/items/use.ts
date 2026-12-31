import { asTyped } from '../../shared/commands';
import { travelerId } from '../../shared/ids';
import { setting } from '../config';
import { acts } from '../conditions/policy';
import type { Action, Answer, Rule } from '../dispatch/action';
import { context, targets, type About, type Seen } from '../dispatch/context';
import { filled } from '../dispatch/fill';
import type { Refusal, Room } from '../rooms';
import type { Traveler } from '../sessions';
import { heldIn, inventoryOf, type Affordance, type Definition, type Instance } from '.';
import { verbs } from './verb';

/** One use a traveler has: an instance they carry, and one affordance of its definition whose verb the server knows. */
export interface Use {
  instance: Instance;
  definition: Definition;
  affordance: Affordance;
}

/** How long a meaning that holds once is spent for: while the step runs, to the end of the round, or as long as the Room is. */
type Once = 'step' | 'round' | 'room';

/** What a conferral means in a Game, as the Game wrote it: a stock word, a rule, or either with targets of its own and a use limit; `also` keeps the unasked meaning and appends the rule. */
type Meaning = string | Rule | { do?: string | Rule; also?: Rule; target?: unknown; once?: Once };

/** One conferral of a use: what it confers, how much, and what that means here — where the Game says. `label` is what the log knows the meaning by. */
interface Meant {
  key: string;
  amount: number;
  label: string;
  meaning: Meaning | undefined;
}

/** A use through the chain: its meaning alone, to be tried; the whole use as one batch; and why it is refused where the trial shows that nothing would apply. */
export interface Chained {
  trial: Action;
  action: Action;
  otherwise: Refusal;
}

/** The uses of what a traveler carries, in the order they carry it: each instance crossed with each affordance whose verb the server knows. */
export function usesOf(room: Room, name: string): Use[] {
  return heldIn(room.items, inventoryOf(name)).flatMap((instance) => {
    const definition = room.library.get(instance.type);
    return definition === undefined ? [] : definition.affordances.filter(({ inert }) => !inert).map((affordance) => ({ instance, definition, affordance }));
  });
}

/**
 * What is conferred, in this Game's units: `damage` and `vitality` are amounts of health, written on the shared scale
 * of 100 and read on the Game's own — with a ceiling of 3, an apple's 20 is 0.6 of a heart; where vitality is `na` they
 * stay on the shared scale. Anything else is the number as written.
 */
export function inUnits(room: Room, confers: Readonly<Record<string, number>>): Record<string, number> {
  const scale = room.sheet.vital ? room.sheet.ceiling / 100 : 1;
  return Object.fromEntries(Object.entries(confers).map(([key, amount]) => [key, key === 'damage' || key === 'vitality' ? amount * scale : amount]));
}

/** What each conferral means now for a traveler: by the running step's `interpret`, else by the Game's, else unasked. */
function meant(room: Room, name: string, confers: Readonly<Record<string, number>>): Meant[] {
  const now = room.spines.now(room, name);
  const running = (now.interpret ?? {}) as Record<string, Meaning>;
  const whole = (room.game.def?.interpret ?? {}) as Record<string, Meaning>;
  return Object.entries(confers).map(([key, amount]) => {
    if (Object.hasOwn(running, key)) return { key, amount, label: `rounds.steps.${now.step}.interpret.${key}`, meaning: running[key] };
    return Object.hasOwn(whole, key) ? { key, amount, label: `interpret.${key}`, meaning: whole[key] } : { key, amount, label: `unasked.${key}`, meaning: undefined };
  });
}

/** A stock meaning as effects: hurt, heal, eliminate and strike the target; `weigh` the user's own pick. A word that is none of them means nothing. */
function stock(word: string, user: string, { target, amount }: About): unknown[] {
  if (word === 'hurt' || word === 'heal' || word === 'strike') return [{ effect: word, target, by: amount }];
  if (word === 'eliminate') return [{ effect: 'eliminate', target }];
  return word === 'weigh' ? [{ effect: 'weigh', who: user, by: amount }] : [];
}

/**
 * The unasked meaning of a conferral, the same in every Game (R3): `damage` aimed at a traveler hurts them where the
 * Game's vitality is other than `na` and does nothing where it is; aimed at any other thing that has health it hurts
 * it, and at one that has none it is a blow, which the thing's material decides. `vitality` heals where health
 * applies. A conferral named after a condition that acts here afflicts it. Anything else means nothing unasked.
 */
function unasked(room: Room, key: string, user: string, about: About): unknown[] {
  const { vital } = room.sheet;
  const aimed = room.things.get(about.target ?? '');
  if (key === 'damage' && aimed?.kind === 'traveler') return vital ? stock('hurt', user, about) : [];
  if (key === 'damage') return stock(typeof aimed?.values.health === 'number' ? 'hurt' : 'strike', user, about);
  if (key === 'vitality') return vital ? stock('heal', user, about) : [];
  return room.shared.conditions.has(key) && acts(room.game, room.node, key) !== undefined ? [{ effect: 'afflict', target: about.target, condition: key }] : [];
}

/** One conferral's meaning as the lists of effects that answer the use, in order: a stock word as data, a rule as itself, and under `also` the unasked meaning before the rule. */
function answers(room: Room, { key, label, meaning }: Meant, user: string, about: About): Answer[] {
  const given = (said: string | Rule): Answer => (typeof said === 'string' ? { label, effects: stock(said, user, about) } : { label, rule: said, about });
  const plain: Answer = { label: `unasked.${key}`, effects: unasked(room, key, user, about) };
  if (meaning === undefined) return [plain];
  if (typeof meaning !== 'object') return [given(meaning)];
  if (meaning.also !== undefined) return [plain, given(meaning.also)];
  return meaning.do === undefined ? [] : [given(meaning.do)];
}

/** What is conferred on a traveler outside a use — a tick of a condition they hold — as the lists of effects that answer it: each conferral by its meaning here, as an item's is. */
export function conferring(room: Room, name: string, confers: Readonly<Record<string, number>>, about: (amount: number) => About): Answer[] {
  return meant(room, name, confers).flatMap((each) => answers(room, each, name, about(each.amount)));
}

/**
 * The legal targets of a use: those the first of its meanings that names its own gives — the things of that id or
 * kind, or the list its function gives — and otherwise, for a verb that takes an aim, every thing here; its user is
 * among them only where the setting `aimAtSelf` says so. A use with neither takes no target: it is about its user.
 */
export function aim(room: Room, read: Seen, traveler: Traveler, { instance, affordance }: Use): { id: string; name: string }[] | undefined {
  const who = travelerId(traveler.name);
  const c = context(room, read, { who, item: instance.id });
  const own = meant(room, traveler.name, affordance.confers).flatMap(({ meaning }) => (typeof meaning === 'object' && meaning.target !== undefined ? [meaning.target] : []))[0];
  if (own !== undefined) return targets(own, c);
  if (verbs.get(affordance.verb)?.aimed !== true) return undefined;
  const self = setting(room.node, 'aimAtSelf');
  return c.world.things().flatMap(({ id, name }) => (id !== who || self ? [{ id, name }] : []));
}

/**
 * What a use means here, in the order of ARCHITECTURE.md 4.6. (1) The Game's `refuse`, by the item's id, a tag of it
 * or the verb: the use is refused in the Game's words. (2) Its aim, where it takes one: what was sent is one of its
 * legal targets, or the use is refused as aimed at none. (3) Each conferral's meaning — the running step's, else the
 * Game's, else the unasked one — but one that holds once and is spent for this traveler. What is given back is that
 * meaning alone as an action, for the gate to try; the whole use as one batch — the verb's cue and its mechanics,
 * then the meaning; and the refusal where the trial shows nothing would apply: that a meaning is spent, or the
 * can't-use chain — the item's own words, the Game's `messages.cantUse`, the stock ones.
 */
export function chain(room: Room, traveler: Traveler, use: Use, sent: string | undefined, read: Seen): Chained | { refusal: Refusal } {
  const { instance, definition, affordance } = use;
  const { verb } = affordance;
  const def = room.game.def;
  const who = travelerId(traveler.name);
  const words = (text: unknown, target: string) => (typeof text === 'string' ? { words: filled(text, { who: traveler.name, target, item: definition.name }) } : {});
  const names = [...definition.tags, verb];

  const refuse = def?.refuse ?? {};
  const refused = names.find((name) => Object.hasOwn(refuse, name));
  if (refused !== undefined) return { refusal: { kind: 'cant-use', verb, item: definition.name, ...words(refuse[refused], '') } };

  const legal = aim(room, read, traveler, use);
  const aimed = legal?.find(({ id }) => id === sent);
  if (legal !== undefined && aimed === undefined) {
    const typed = sent === undefined ? undefined : asTyped(sent);
    return { refusal: { kind: 'not-a-target', command: verb, ...(typed === undefined ? {} : { target: typed }), ...words(def?.messages?.notATarget, typed ?? 'nothing') } };
  }

  const now = room.spines.now(room, traveler.name);
  const scope: Record<Once, string> = { room: 'room', round: `round ${now.round}`, step: `round ${now.round} step ${now.step}` };
  const about = (amount: number): About => ({ who, target: aimed?.id ?? who, item: instance.id, amount });
  const lists: Answer[] = [];
  const marks: string[] = [];
  let spent = false;
  for (const each of meant(room, traveler.name, inUnits(room, affordance.confers))) {
    const once = typeof each.meaning === 'object' ? each.meaning.once : undefined;
    const mark = once === undefined ? undefined : `use ${each.label} ${scope[once]} ${traveler.name}`;
    if (mark !== undefined && room.once.has(mark)) {
      spent = true;
      continue;
    }
    if (mark !== undefined) marks.push(mark);
    lists.push(...answers(room, each, traveler.name, about(each.amount)));
  }

  const target = aimed?.name ?? traveler.name;
  const told = { verb, item: definition.name };
  const otherwise: Refusal = spent ? { kind: 'already-used', ...told, ...words(def?.messages?.alreadyUsed, target) } : { kind: 'cant-use', ...told, ...words(definition.cantUse ?? def?.messages?.cantUse, target) };
  const free = names.some((name) => def?.free?.includes(name) === true);
  const mechanics: Answer = { label: `verbs.${verb}`, effects: [{ effect: 'cue', name: verb }, { effect: 'spend', who: traveler.name, item: instance.id, verb, free, marks }] };
  const action = (answering: Answer[]): Action => ({ name: verb, about: about(0), raised: { name: verb, who: traveler, data: { item: instance.id, target: aimed?.id } }, answers: answering });
  return { trial: action(lists), action: action([mechanics, ...lists]), otherwise };
}
