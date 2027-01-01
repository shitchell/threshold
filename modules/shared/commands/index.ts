import { travelerId, travelerOf } from '../ids';
import { declared, type Both } from './settings';

export type { Both };

/** One thing a slot can be filled with. Its id is what an act carries; its name and its letter are other ways to type it. */
export type Option = { id: string; name?: string; letter?: string };

/** One slot of a command: its options, or only how many there are; a text slot has neither. One that is `optional` may be left out. Its `own` are the sender's own among what the slot knows: each is named as an option is, and is not theirs to take. Its `gone` are what it held until a blow took them out: each is still named as an option is, and is there for nobody to take. One marked `wholeNames` takes a traveler by their whole name alone: a part of a name names no traveler there. */
export type Slot = { slot: 'item' | 'target' | 'choice' | 'text'; options?: Option[]; own?: Option[]; gone?: Option[]; count?: number; optional?: true; wholeNames?: true };

/** A command possible now. Its label is what is shown and typed; its name is what an act carries. */
export type Command = { name: string; label: string; slots: Slot[] };

/** What a typed line and a tap both become: the body of the wire's `act`. */
export type Act = { name: string; item?: string; target?: string; choice?: string; text?: string };

/** Why a typed line is no command, as data. Its words are in `shared/words`, under `command/<kind>`. */
export type Refusal =
  | { kind: 'unknown'; word: string; expected: 'command' | Slot['slot']; nearest?: string }
  | { kind: 'ambiguous'; word: string; candidates: Option[] }
  | { kind: 'own'; word: string; option: Option }
  /** `act` is what the line would send were the thing still there, where the rest of the line fits: a client may send it, for the server to refuse in its own words. */
  | { kind: 'gone'; word: string; option: Option; act?: Act }
  | { kind: 'both'; word: string; travelers: Option[]; things: Option[] }
  | { kind: 'missing'; command: Command; slot: Slot['slot'] }
  | { kind: 'extra'; command: Command; words: string };

export type Match = { act: Act } | { refusal: Refusal };

const kinds: Record<Refusal['kind'], true> = { unknown: true, ambiguous: true, own: true, gone: true, both: true, missing: true, extra: true };

/** Every kind of refusal `match` can give: the pieces of this module that need words. */
export const refusals = Object.keys(kinds);

/** How many options of one slot a command list shows before it shows their count instead. */
export const optionsShown = 8;

/** A phrase as it is compared: any case, any spacing. */
function plain(text: string): string {
  return text.trim().toLowerCase().split(/\s+/).join(' ');
}

/** The ways a phrase names an option outright, strongest first. */
const outright: ((option: Option, phrase: string) => boolean)[] = [
  (option, phrase) => plain(option.id) === phrase,
  (option, phrase) => option.name !== undefined && plain(option.name) === phrase,
  (option, phrase) => option.letter !== undefined && plain(option.letter) === phrase,
];

/** The last way, and the only one that can name several: the start of an id or a name. */
const starts = (option: Option, phrase: string): boolean => [option.id, option.name].some((handle) => handle !== undefined && plain(handle).startsWith(phrase));

/** The mark in front of a word that types one sort and never the other: `@ada` is the traveler of that name, `%ada` the thing of that id. */
const marks = { traveler: '@', thing: '%' };

const isTraveler = (option: Option): boolean => travelerOf(option.id) !== undefined;

/** An option as it is typed with its mark: `@ada` for a traveler's, `%troll` for any other thing's. */
export function marked(option: Option): string {
  const name = travelerOf(option.id);
  return name === undefined ? `${marks.thing}${option.id}` : `${marks.traveler}${name}`;
}

/** A word typed with a mark, as the id it names where no option is there to be named: the id of the traveler's thing, or the thing's as typed. Any other word is as it was typed. */
function unmarked(word: string): string {
  const rest = word.slice(1);
  if (rest === '') return word;
  return word.startsWith(marks.traveler) ? travelerId(rest) : word.startsWith(marks.thing) ? rest : word;
}

/** An id a slot was sent, as the word that types it — what a reply and the log print of one that names nothing there: the id of the thing a traveler is by the traveler's mark and their name, and any other as it is. That id is never printed. */
export function asTyped(id: string): string {
  const name = travelerOf(id);
  return name === undefined ? id : `${marks.traveler}${name}`;
}

/** Whether a slot takes a traveler and a thing: what it knows — its options, the sender's own, what a blow took out of it — holds a traveler and another thing. */
export function takesBoth({ options = [], own = [], gone = [] }: Slot): boolean {
  const known = [...options, ...own, ...gone];
  return known.some(isTraveler) && !known.every(isTraveler);
}

/** Those of the options a phrase names outright, by the strongest way that names any. */
function outrightly(options: Option[], phrase: string): Option[] {
  for (const way of outright) {
    const found = options.filter((option) => way(option, phrase));
    if (found.length > 0) return found;
  }
  return [];
}

/** Those of the options a phrase names by its mark: a traveler's by `@` and their name, any other thing's by `%` and what names it outright. With no mark, none. */
function byMark(options: Option[], phrase: string): Option[] {
  const rest = phrase.slice(1);
  if (phrase.startsWith(marks.traveler)) return options.filter((option) => isTraveler(option) && plain(travelerOf(option.id) ?? '') === rest);
  return phrase.startsWith(marks.thing) ? outrightly(options.filter((option) => !isTraveler(option)), rest) : [];
}

type Named = { options: Option[] } | { own: Option } | { gone: Option } | { travelers: Option[]; things: Option[] };

/**
 * What a phrase names: the options its mark names; with no mark, or one that names none, the options by the strongest
 * way that names any — or one of the sender's own. Where it names outright both a traveler and another thing, `both`
 * says which is meant, or that neither is. Their own is named outright or not at all, after any option the phrase
 * names outright and before any that only starts so. What is gone is named outright or not at all, among the things
 * that are options: the strongest way that names any of them names it where it names none that is here — so its
 * letter is never how another option starts — and it is then the thing the phrase names, for `both` too. In a slot of
 * `wholeNames`, a phrase that starts the names of travelers and of nothing else names nobody: one that starts a
 * thing's too is of several, as it is in any slot.
 */
function named(options: Option[], phrase: string, { own = [], gone = [], wholeNames }: Pick<Slot, 'own' | 'gone' | 'wholeNames'>, both: Both): Named {
  /** Of what a way named, the options that are here — or, where it named none of them, the first that is gone. */
  const known = (found: Option[]): Named | undefined => {
    const here = found.filter((option) => !gone.includes(option));
    return here.length > 0 ? { options: here } : found[0] === undefined ? undefined : { gone: found[0] };
  };
  const byTheirMark = known(byMark([...options, ...gone], phrase));
  if (byTheirMark !== undefined) return byTheirMark;
  const travelers = outrightly(options.filter(isTraveler), phrase);
  const thing = known(outrightly([...options.filter((option) => !isTraveler(option)), ...gone], phrase));
  if (travelers.length > 0 && thing !== undefined) {
    if (both === 'refused') return { travelers, things: 'gone' in thing ? [thing.gone] : 'options' in thing ? thing.options : [] };
    return both === 'thing' ? thing : { options: travelers };
  }
  if (travelers.length > 0) return { options: travelers };
  if (thing !== undefined) return thing;
  const theirs = byMark(own, phrase)[0] ?? own.find((option) => outright.some((way) => way(option, phrase)));
  if (theirs !== undefined) return { own: theirs };
  const started = options.filter((option) => starts(option, phrase));
  return { options: wholeNames && started.every(isTraveler) ? [] : started };
}

/** How many single-character edits turn one word into the other. */
function distance(from: string, to: string): number {
  let row = Array.from({ length: to.length + 1 }, (_, at) => at);
  for (let i = 1; i <= from.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= to.length; j += 1) {
      next.push(Math.min((next[j - 1] ?? 0) + 1, (row[j] ?? 0) + 1, (row[j - 1] ?? 0) + (from[i - 1] === to[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[to.length] ?? 0;
}

/** The valid word nearest to what was typed, as it is written; the first of equals. */
function nearest(word: string, valid: string[]): string | undefined {
  let best: { word: string; far: number } | undefined;
  for (const candidate of valid) {
    const far = distance(plain(word), plain(candidate));
    if (best === undefined || far < best.far) best = { word: candidate, far };
  }
  return best?.word;
}

/** A refusal, and how many words of the line were taken before it. */
type Refused = { refusal: Refusal; reached: number };
type Filled = { act: Act } | Refused;

/**
 * A typed line against the commands possible now: the longest label that starts the line, then that command's slots in
 * order. A slot takes the longest run of words that names any of its options — by id, by name, by letter, then by
 * prefix — and a run that names one of the sender's own is refused as theirs, and one that names what a blow took out
 * of the slot as gone. A word with a mark in front names one
 * sort alone: `@ada` the traveler, `%ada` the thing. With none, a run that names both a traveler and another thing is
 * taken as `both` says — the setting `wordNamingBoth`, as the command list was sent with it — and in a slot marked
 * `wholeNames` a run that is only how a traveler's name starts names nobody. A slot that may be left
 * out is passed over where the line ends before it. Several commands may carry one label (a verb, once per item): the first that the
 * whole line fits is the match, and otherwise the refusal is that of the one whose slots took the most words.
 */
export function match(line: string, commands: Command[], both: Both = declared.wordNamingBoth.default): Match {
  const words = [...line.matchAll(/\S+/g)].map((found) => ({ text: found[0], at: found.index }));
  const typed = words.map((word) => word.text.toLowerCase());
  const rest = (position: number): string => line.slice(words[position]?.at ?? line.length).trimEnd();

  const starting = commands.flatMap((command) => {
    const label = plain(command.label).split(' ');
    return label.every((word, at) => typed[at] === word) ? [{ command, length: label.length }] : [];
  });
  const longest = Math.max(0, ...starting.map(({ length }) => length));
  const labelled = starting.filter(({ length }) => length === longest).map(({ command }) => command);
  const labels = commands.map((command) => command.label);
  const noCommand: Refusal = { kind: 'unknown', word: words[0]?.text ?? '', expected: 'command', nearest: nearest(typed[0] ?? '', labels) };

  const items = labelled.flatMap((command) => command.slots.flatMap((slot) => (slot.slot === 'item' ? (slot.options ?? []) : [])));
  const oneItem = new Set(items.map((item) => item.id)).size === 1;

  function fill(command: Command, index: number, position: number, act: Act): Filled {
    const slot = command.slots[index];
    const word = words[position];
    if (slot === undefined) return word === undefined ? { act } : { refusal: { kind: 'extra', command, words: rest(position) }, reached: position };
    if (slot.optional && word === undefined) return fill(command, index + 1, position, act);
    const missing: Refused = { refusal: { kind: 'missing', command, slot: slot.slot }, reached: position };
    if (slot.slot === 'text') return word === undefined ? missing : fill(command, index + 1, words.length, { ...act, text: rest(position) });
    if (slot.options === undefined) return word === undefined ? missing : fill(command, index + 1, position + 1, { ...act, [slot.slot]: unmarked(word.text) });

    const only = slot.options[0];
    const without = slot.slot === 'item' && oneItem && only !== undefined ? fill(command, index + 1, position, { ...act, item: only.id }) : undefined;
    for (let length = words.length - position; length > 0; length -= 1) {
      const found = named(slot.options, typed.slice(position, position + length).join(' '), slot, both);
      const run = rest(position).split(/\s+/).slice(0, length).join(' ');
      if ('own' in found) return { refusal: { kind: 'own', word: run, option: found.own }, reached: position };
      if ('gone' in found) {
        const sent = fill(command, index + 1, position + length, { ...act, [slot.slot]: found.gone.id });
        return { refusal: { kind: 'gone', word: run, option: found.gone, ...('act' in sent ? { act: sent.act } : {}) }, reached: position };
      }
      if ('travelers' in found) return { refusal: { kind: 'both', word: run, ...found }, reached: position };
      const [option] = found.options;
      if (option === undefined) continue;
      if (found.options.length > 1) return { refusal: { kind: 'ambiguous', word: run, candidates: found.options }, reached: position };
      const filled = fill(command, index + 1, position + length, { ...act, [slot.slot]: option.id });
      return 'refusal' in filled && without !== undefined && 'act' in without ? without : filled;
    }
    if (without !== undefined) return without;
    if (word === undefined) return missing;
    const valid = slot.options.flatMap((option) => [...(isTraveler(option) ? [] : [option.id]), ...(option.name === undefined ? [] : [option.name])]);
    return { refusal: { kind: 'unknown', word: word.text, expected: slot.slot, nearest: nearest(word.text, valid) }, reached: position };
  }

  let furthest: Refused = { refusal: noCommand, reached: -1 };
  for (const command of labelled) {
    const filled = fill(command, 0, longest, { name: command.name });
    if ('act' in filled) return { act: filled.act };
    if (filled.reached > furthest.reached) furthest = filled;
  }
  return { refusal: furthest.refusal };
}

/** An option's letter, where it has one: its own, or an id that is a single letter. */
function letter(option: Option): string | undefined {
  return (option.letter ?? (/^[A-Za-z]$/.test(option.id) ? option.id : undefined))?.toUpperCase();
}

/** What each option is called in print: its name, or its id where it has none — and ids for all where two would be called the same, a traveler by their mark and name: the id of their thing is never printed. */
export function handles(options: Option[]): string[] {
  const names = options.map((option) => option.name ?? option.id);
  return new Set(names.map(plain)).size === names.length ? names : options.map((option) => (isTraveler(option) ? marked(option) : option.id));
}

/** One slot as a command list shows it: `…` for text, the one option, the options between angle brackets, or their count. */
function place(slot: Slot, shown: number): string {
  if (slot.slot === 'text') return '…';
  const options = slot.options ?? [];
  if (options.length === 0 || options.length > shown) return `<${slot.count ?? options.length} ${slot.slot}s>`;
  if (options.length === 1) return handles(options).join();
  const letters = options.flatMap((option) => letter(option) ?? []);
  if (letters.length < options.length) return `<${handles(options).join('|')}>`;
  const runsOn = letters.every((each, at) => at === 0 || each.charCodeAt(0) === (letters[at - 1] ?? '').charCodeAt(0) + 1);
  return runsOn ? `<${letters[0]}-${letters[letters.length - 1]}>` : `<${letters.join('|')}>`;
}

/** One command as it is typed, with its slots: `shoot pistol <A-D>`. A slot that may be left out is between square brackets: `enter <A-D> [watch]`. */
export function usage(command: Command, shown: number = optionsShown): string {
  return [command.label, ...command.slots.map((slot) => (slot.optional ? `[${place(slot, shown)}]` : place(slot, shown)))].join(' ');
}

/** The command list in one line: `guess <A-D> · consume apple · inventory · leave`. */
export function list(commands: Command[], shown: number = optionsShown): string {
  return commands.map((command) => usage(command, shown)).join(' · ');
}
