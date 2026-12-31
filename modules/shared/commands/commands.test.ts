import { describe, expect, it } from 'vitest';
import { travelerId } from '../ids';
import { messages } from '../wire';
import { say, type Viewer } from '../words';
import { list, match, optionsShown, refusals, type Command, type Option } from './index';

const viewer: Viewer = { units: 'metric' };

const planets: Option[] = [
  { id: 'A', name: 'Jupiter' },
  { id: 'B', name: 'Saturn' },
  { id: 'C', name: 'Uranus' },
  { id: 'D', name: 'Neptune' },
];
const guess = (options: Option[]): Command => ({ name: 'guess', label: 'guess', slots: [{ slot: 'choice', options }] });
const vote = (options: Option[], own: Option[]): Command => ({ name: 'vote', label: 'vote', slots: [{ slot: 'target', options, own }] });
const inventory: Command = { name: 'inventory', label: 'inventory', slots: [] };
const leave: Command = { name: 'leave', label: 'leave', slots: [] };
const trivia = [guess(planets), inventory, leave];

const shoot = (item: Option, targets: Option[]): Command => ({
  name: 'shoot',
  label: 'shoot',
  slots: [
    { slot: 'item', options: [item] },
    { slot: 'target', options: targets },
  ],
});
/** `enter`, as a hub lists it: what to enter, and a word that may be left out. */
const enter: Command = {
  name: 'enter',
  label: 'enter',
  slots: [
    { slot: 'target', options: [{ id: 'poke' }, { id: 'ZKKD' }] },
    { slot: 'choice', options: [{ id: 'watch' }], optional: true },
  ],
};
const pistol: Option = { id: 'pistol-1', name: 'pistol' };
const sling: Option = { id: 'sling-1', name: 'sling' };

/** What the text client prints for a line that matched nothing. */
async function refused(line: string, commands: Command[]): Promise<string> {
  const result = match(line, commands);
  if (!('refusal' in result)) throw new Error(`"${line}" was matched`);
  return (await say('command', result.refusal.kind, result.refusal, viewer)).join('\n');
}

describe('a typed line is matched to a command', () => {
  it('guess sat matches choice B of Jupiter, Saturn, Uranus, Neptune', () => {
    expect(match('guess sat', trivia)).toEqual({ act: { name: 'guess', choice: 'B' } });
  });

  it('a slot takes an option by id, by name, by letter, then by unique prefix, whatever the case', () => {
    const doors = guess([
      { id: 'oak', name: 'The Old Door', letter: 'X' },
      { id: 'x', name: 'Iron Gate', letter: 'Y' },
      { id: 'the', name: 'Y' },
    ]);
    const choice = (line: string): unknown => match(line, [doors]);
    expect(choice('guess OAK')).toEqual({ act: { name: 'guess', choice: 'oak' } });
    expect(choice('guess iron gate')).toEqual({ act: { name: 'guess', choice: 'x' } });
    expect(choice('GUESS x')).toEqual({ act: { name: 'guess', choice: 'x' } });
    expect(choice('guess y')).toEqual({ act: { name: 'guess', choice: 'the' } });
    expect(choice('guess X')).toEqual({ act: { name: 'guess', choice: 'x' } });
    expect(choice('guess the')).toEqual({ act: { name: 'guess', choice: 'the' } });
    expect(choice('guess ir')).toEqual({ act: { name: 'guess', choice: 'x' } });
    expect(choice('guess oa')).toEqual({ act: { name: 'guess', choice: 'oak' } });
  });

  it('an option that carries a letter is taken by it', () => {
    const lettered = guess([
      { id: 'troll', name: 'Troll', letter: 'A' },
      { id: 'goblin', name: 'Goblin', letter: 'B' },
    ]);
    expect(match('guess b', [lettered])).toEqual({ act: { name: 'guess', choice: 'goblin' } });
  });

  it('the command is the label that is typed, and the act carries its name', () => {
    const step: Command = { name: 'answer', label: 'guess', slots: [{ slot: 'choice', options: planets }] };
    expect(match('guess b', [step])).toEqual({ act: { name: 'answer', choice: 'B' } });
    expect(match('answer b', [step])).toEqual({ refusal: { kind: 'unknown', word: 'answer', expected: 'command', nearest: 'guess' } });
  });

  it('the longest name that starts the line is the command', () => {
    const go: Command = { name: 'go', label: 'go', slots: [{ slot: 'target', options: [{ id: 'back' }, { id: 'north' }] }] };
    const goBack: Command = { name: 'retreat', label: 'go back', slots: [] };
    expect(match('go back', [go, goBack])).toEqual({ act: { name: 'retreat' } });
    expect(match('Go  North', [go, goBack])).toEqual({ act: { name: 'go', target: 'north' } });
  });

  it('slots are taken in order: item, target, then choice', () => {
    const play: Command = {
      name: 'play',
      label: 'play',
      slots: [
        { slot: 'item', options: [{ id: '8H' }, { id: 'QS' }] },
        { slot: 'target', options: [{ id: 'ada' }, { id: 'bo' }] },
        { slot: 'choice', options: [{ id: 'spades' }, { id: 'hearts' }] },
      ],
    };
    expect(match('play 8h bo spades', [play])).toEqual({ act: { name: 'play', item: '8H', target: 'bo', choice: 'spades' } });
  });

  it('a name of several words is one option', () => {
    const take: Command = {
      name: 'take',
      label: 'take',
      slots: [{ slot: 'target', options: [{ id: 'key', name: 'rusty key' }, { id: 'ring', name: 'rusty key ring' }, { id: 'lamp', name: 'lantern' }] }],
    };
    expect(match('take rusty key', [take])).toEqual({ act: { name: 'take', target: 'key' } });
    expect(match('take rusty key ring', [take])).toEqual({ act: { name: 'take', target: 'ring' } });
    expect(match('take rusty key r', [take])).toEqual({ act: { name: 'take', target: 'ring' } });
  });

  it('a traveler holding one item with the verb may leave the item out', () => {
    const commands = [shoot(pistol, planets)];
    expect(match('shoot pistol b', commands)).toEqual({ act: { name: 'shoot', item: 'pistol-1', target: 'B' } });
    expect(match('shoot b', commands)).toEqual({ act: { name: 'shoot', item: 'pistol-1', target: 'B' } });
    expect(match('shoot p', [shoot(pistol, [{ id: 'A', name: 'Pluto' }, { id: 'B', name: 'Saturn' }])])).toEqual({
      act: { name: 'shoot', item: 'pistol-1', target: 'A' },
    });
  });

  it('with two items for the verb the item must be typed, and each item keeps its own targets', () => {
    const commands = [shoot(pistol, planets), shoot(sling, planets.slice(0, 2))];
    expect(match('shoot sling b', commands)).toEqual({ act: { name: 'shoot', item: 'sling-1', target: 'B' } });
    expect(match('shoot pistol d', commands)).toEqual({ act: { name: 'shoot', item: 'pistol-1', target: 'D' } });
    expect(match('shoot b', commands)).toEqual({ refusal: { kind: 'unknown', word: 'b', expected: 'item', nearest: 'pistol' } });
    expect(match('shoot sling d', commands)).toEqual({ refusal: { kind: 'unknown', word: 'd', expected: 'target', nearest: 'A' } });
  });

  it('a text slot takes the rest of the line as it was typed', () => {
    const write: Command = { name: 'write', label: 'write', slots: [{ slot: 'text' }] };
    expect(match('write  The Moon,  obviously ', [write])).toEqual({ act: { name: 'write', text: 'The Moon,  obviously' } });
  });

  it('a slot that says only how many options it has takes one word as its id', () => {
    const take: Command = { name: 'take', label: 'take', slots: [{ slot: 'target', count: 40 }] };
    expect(match('take coin-3', [take])).toEqual({ act: { name: 'take', target: 'coin-3' } });
  });

  it('a slot that may be left out: where the line ends before it, the act carries nothing for it', () => {
    expect(match('enter poke', [enter])).toEqual({ act: { name: 'enter', target: 'poke' } });
  });

  it('a slot that may be left out takes its option when it is typed', () => {
    expect(match('enter zkkd Watch', [enter])).toEqual({ act: { name: 'enter', target: 'ZKKD', choice: 'watch' } });
  });
});

describe('a typed line that matches nothing is refused, and the refusal teaches', () => {
  it('guess s among Saturn and Six is refused with both names', async () => {
    const two = [guess([{ id: 'A', name: 'Saturn' }, { id: 'B', name: 'Six' }, { id: 'C', name: 'Mars' }])];
    expect(match('guess s', two)).toEqual({
      refusal: { kind: 'ambiguous', word: 's', candidates: [{ id: 'A', name: 'Saturn' }, { id: 'B', name: 'Six' }] },
    });
    const printed = await refused('guess s', two);
    expect(printed).toContain('Saturn');
    expect(printed).toContain('Six');
    expect(printed).not.toContain('Mars');
  });

  it('gues b answers did you mean guess?', async () => {
    expect(match('gues b', trivia)).toEqual({ refusal: { kind: 'unknown', word: 'gues', expected: 'command', nearest: 'guess' } });
    expect(await refused('gues b', trivia)).toContain('did you mean guess?');
  });

  it('a word that is no option names the nearest one', async () => {
    expect(match('guess satrun', trivia)).toEqual({ refusal: { kind: 'unknown', word: 'satrun', expected: 'choice', nearest: 'Saturn' } });
    expect(await refused('guess satrun', trivia)).toContain('did you mean Saturn?');
  });

  it('an exact word is taken before a prefix, so only a prefix can be ambiguous', () => {
    const keys = guess([{ id: 'key' }, { id: 'keyring' }, { id: 'kettle' }]);
    expect(match('guess key', [keys])).toEqual({ act: { name: 'guess', choice: 'key' } });
    expect(match('guess ke', [keys])).toEqual({ refusal: { kind: 'ambiguous', word: 'ke', candidates: [{ id: 'key' }, { id: 'keyring' }, { id: 'kettle' }] } });
  });

  it('two options that share a name are told apart by their ids', async () => {
    const eat: Command = { name: 'eat', label: 'eat', slots: [{ slot: 'item', options: [{ id: 'apple-1', name: 'apple' }, { id: 'apple-2', name: 'apple' }] }] };
    expect(match('eat apple-2', [eat])).toEqual({ act: { name: 'eat', item: 'apple-2' } });
    const printed = await refused('eat apple', [eat]);
    expect(printed).toContain('apple-1');
    expect(printed).toContain('apple-2');
  });

  it('a command with a slot left empty says what it needs', async () => {
    expect(match('guess', trivia)).toEqual({ refusal: { kind: 'missing', command: trivia[0], slot: 'choice' } });
    expect(await refused('guess', trivia)).toContain('guess <A-D>');
  });

  it('words after the last slot are refused: free text belongs to a text slot only', async () => {
    expect(match('leave now please', trivia)).toEqual({ refusal: { kind: 'extra', command: leave, words: 'now please' } });
    expect(await refused('leave now please', trivia)).toContain('now please');
    expect(match('guess b loudly', trivia)).toEqual({ refusal: { kind: 'extra', command: trivia[0], words: 'loudly' } });
  });

  it('a word for a slot that may be left out, which is none of its options, is refused with the nearest: it is not passed over', async () => {
    expect(match('enter poke extra', [enter])).toEqual({ refusal: { kind: 'unknown', word: 'extra', expected: 'choice', nearest: 'watch' } });
    expect(await refused('enter poke extra', [enter])).toContain('did you mean watch?');
  });

  it('a slot that may be left out does not excuse the slot before it', () => {
    expect(match('enter', [enter])).toEqual({ refusal: { kind: 'missing', command: enter, slot: 'target' } });
  });

  it('an empty line is refused like any other miss, and where nothing is possible there is no nearest word', () => {
    expect(match('   ', trivia)).toEqual({ refusal: { kind: 'unknown', word: '', expected: 'command', nearest: 'guess' } });
    expect(match('guess b', [])).toEqual({ refusal: { kind: 'unknown', word: 'guess', expected: 'command' } });
  });

  it('every kind of refusal is one the grammar can give', () => {
    const poke: Command = { name: 'poke', label: 'poke', slots: [{ slot: 'target', options: [{ id: travelerId('ada'), name: 'ada' }, { id: 'ada' }] }] };
    const two = [guess([{ id: 'A', name: 'Saturn' }, { id: 'B', name: 'Six' }]), leave, { ...vote([{ id: 'A', name: 'bless you' }], [{ id: 'B', name: 'no' }]), slots: [{ slot: 'target' as const, options: [{ id: 'A', name: 'bless you' }], own: [{ id: 'B', name: 'no' }], gone: [{ id: 'C', name: 'cheers' }] }] }, poke];
    const kinds = ['gues b', 'guess s', 'guess', 'leave now', 'vote no', 'poke ada', 'vote c'].map((line) => {
      const result = match(line, two);
      return 'refusal' in result ? result.refusal.kind : 'matched';
    });
    expect([...kinds].sort()).toEqual([...refusals].sort());
  });
});

describe("a slot knows the sender's own options, and does not offer them", () => {
  /** Three cards, of which B is the sender's own: A and C are offered. */
  const cards = [vote([{ id: 'A', name: 'bless you' }, { id: 'C', name: 'not again' }], [{ id: 'B', name: 'no' }])];

  it("the sender's own, by its letter or by its own words, is refused as theirs and is never the option that starts so", async () => {
    expect(match('vote no', cards)).toEqual({ refusal: { kind: 'own', word: 'no', option: { id: 'B', name: 'no' } } });
    expect(match('vote B', cards)).toEqual({ refusal: { kind: 'own', word: 'B', option: { id: 'B', name: 'no' } } });
    expect(match('vote  No', cards)).toMatchObject({ refusal: { kind: 'own', word: 'No' } });
    expect(await refused('vote no', cards)).toContain('your own');
  });

  it('its own words of several words are refused whole, and the first of them alone is the offered option of that name', () => {
    const two = [vote([{ id: 'A', name: 'darn' }], [{ id: 'B', name: 'darn it' }])];
    expect(match('vote darn it', two)).toEqual({ refusal: { kind: 'own', word: 'darn it', option: { id: 'B', name: 'darn it' } } });
    expect(match('vote DARN', two)).toEqual({ act: { name: 'vote', target: 'A' } });
  });

  it('what is offered is taken as before: by its words, by its letter, by a start that is not the whole of the sender\'s own; and the list shows the offered alone', () => {
    expect(match('vote not again', cards)).toEqual({ act: { name: 'vote', target: 'C' } });
    expect(match('vote a', cards)).toEqual({ act: { name: 'vote', target: 'A' } });
    expect(match('vote n', cards)).toEqual({ act: { name: 'vote', target: 'C' } });
    expect(match('vote not', cards)).toEqual({ act: { name: 'vote', target: 'C' } });
    expect(list(cards)).toBe('vote <A|C>');
  });

  it("an offered option the word names outright is taken, though the word is the letter of the sender's own", () => {
    const lettered = [vote([{ id: 'A', name: 'C' }, { id: 'B', name: 'apple' }], [{ id: 'C', name: 'cherry' }])];
    expect(match('vote C', lettered)).toEqual({ act: { name: 'vote', target: 'A' } });
    expect(match('vote cherry', lettered)).toMatchObject({ refusal: { kind: 'own' } });
  });
});

describe('a slot knows what a blow took out of it, and refuses it by name', () => {
  /** A poll of four cards after a blow broke A: three are left, and the words of one begin as the letter of the broken one does. */
  const out = { id: 'A', name: 'Atlantic' };
  const left = [{ id: 'B', name: 'Indian' }, { id: 'C', name: 'Arctic' }, { id: 'D', name: 'Pacific' }];
  const poll: Command = { name: 'guess', label: 'guess', slots: [{ slot: 'target', options: left, gone: [out] }] };
  /** A shot at what is there: the cards that are left and a traveler, whose name begins so too. */
  const aimed = (traveler: string): Command => ({
    name: 'shoot',
    label: 'shoot',
    slots: [{ slot: 'item', options: [{ id: 'pistol-1', name: 'pistol' }] }, { slot: 'target', options: [{ id: travelerId(traveler), name: traveler }, ...left], gone: [out] }],
  });

  it('its letter, its words and its marked id are refused as gone, each with the act a client may send for the server to say why: none is the card or the traveler that starts so', async () => {
    expect(match('guess A', [poll])).toEqual({ refusal: { kind: 'gone', word: 'A', option: out, act: { name: 'guess', target: 'A' } } });
    expect(match('guess atlantic', [poll])).toEqual({ refusal: { kind: 'gone', word: 'atlantic', option: out, act: { name: 'guess', target: 'A' } } });
    expect(match('guess %a', [poll])).toEqual({ refusal: { kind: 'gone', word: '%a', option: out, act: { name: 'guess', target: 'A' } } });
    expect(match('shoot pistol A', [aimed('ada')])).toEqual({ refusal: { kind: 'gone', word: 'A', option: out, act: { name: 'shoot', item: 'pistol-1', target: 'A' } } });
    expect(await refused('guess A', [poll])).toContain('Atlantic');
  });

  it('where the rest of the line fits no command, it is refused as gone with no act', () => {
    expect(match('guess A twice', [poll])).toEqual({ refusal: { kind: 'gone', word: 'A', option: out } });
  });

  it('what is left is taken as before — by its letter, by its words, by a start — and a start of what is gone names nothing; the list shows what is left alone', () => {
    expect(match('guess c', [poll])).toEqual({ act: { name: 'guess', target: 'C' } });
    expect(match('guess ar', [poll])).toEqual({ act: { name: 'guess', target: 'C' } });
    expect(match('guess atl', [poll])).toMatchObject({ refusal: { kind: 'unknown', word: 'atl' } });
    expect(match('shoot pistol ad', [aimed('ada')])).toEqual({ act: { name: 'shoot', item: 'pistol-1', target: travelerId('ada') } });
    expect(list([poll])).toBe('guess <B-D>');
  });

  it('a thing that is here is taken where the word names it as strongly, and what is gone where it names that more strongly: an id comes before a name', () => {
    const grab = (options: Option[], gone: Option[]): Command => ({ name: 'grab', label: 'grab', slots: [{ slot: 'target', options, gone }] });
    const lanterns = [grab([{ id: 'lantern-2', name: 'lantern' }], [{ id: 'lantern-1', name: 'lantern' }])];
    expect(match('grab lantern', lanterns)).toEqual({ act: { name: 'grab', target: 'lantern-2' } });
    expect(match('grab lantern-1', lanterns)).toMatchObject({ refusal: { kind: 'gone', option: { id: 'lantern-1' } } });
    const lettered = [grab([{ id: 'B', name: 'A' }], [{ id: 'A', name: 'one' }])];
    expect(match('grab A', lettered)).toMatchObject({ refusal: { kind: 'gone', option: { id: 'A' } } });
    expect(match('grab %A', lettered)).toMatchObject({ refusal: { kind: 'gone', option: { id: 'A' } } });
    expect(match('grab b', lettered)).toEqual({ act: { name: 'grab', target: 'B' } });
  });

  it('a word that names a traveler and what is gone is taken as one that names a traveler and a thing: as `both` says, and each by its mark', () => {
    const called = [aimed('A')];
    const traveler = { id: travelerId('A'), name: 'A' };
    expect(match('shoot pistol A', called)).toEqual({ refusal: { kind: 'both', word: 'A', travelers: [traveler], things: [out] } });
    expect(match('shoot pistol A', called, 'traveler')).toEqual({ act: { name: 'shoot', item: 'pistol-1', target: traveler.id } });
    expect(match('shoot pistol A', called, 'thing')).toMatchObject({ refusal: { kind: 'gone', option: out } });
    expect(match('shoot pistol @A', called)).toEqual({ act: { name: 'shoot', item: 'pistol-1', target: traveler.id } });
    expect(match('shoot pistol %A', called)).toMatchObject({ refusal: { kind: 'gone', option: out } });
  });
});

it('the list a commands message carries off the wire is one this module reads', () => {
  const message = messages.commands.parse({
    type: 'commands',
    rev: 3,
    wordNamingBoth: 'refused',
    commands: [{ name: 'guess', label: 'guess', slots: [{ slot: 'choice', options: [{ id: 'A', name: 'Jupiter' }, { id: 'B', name: 'Saturn' }] }] }],
  });
  expect(match('guess sat', message.commands)).toEqual({ act: { name: 'guess', choice: 'B' } });
  expect(list(message.commands)).toBe('guess <A-B>');
});

describe('a command list is printed', () => {
  const consume: Command = { name: 'consume', label: 'consume', slots: [{ slot: 'item', options: [{ id: 'apple-1', name: 'apple' }] }] };

  it('each command with its slots, the options of a slot shown', () => {
    expect(list([guess(planets), consume, shoot(pistol, planets), inventory, leave])).toBe(
      'guess <A-D> · consume apple · shoot pistol <A-D> · inventory · leave',
    );
  });

  it('options show by name, or by id where they have none or two share one', () => {
    const go: Command = { name: 'go', label: 'go', slots: [{ slot: 'target', options: [{ id: 'north' }, { id: 'cellar', name: 'the cellar' }] }] };
    const eat: Command = { name: 'eat', label: 'eat', slots: [{ slot: 'item', options: [{ id: 'apple-1', name: 'apple' }, { id: 'apple-2', name: 'apple' }] }] };
    expect(list([go, eat])).toBe('go <north|the cellar> · eat <apple-1|apple-2>');
  });

  it('letters that do not run on are listed one by one', () => {
    expect(list([guess([planets[0]!, planets[2]!, planets[3]!])])).toBe('guess <A|C|D>');
  });

  it('a slot that may be left out shows between square brackets', () => {
    expect(list([enter])).toBe('enter <poke|ZKKD> [watch]');
  });

  it('a text slot shows as an ellipsis', () => {
    expect(list([{ name: 'write', label: 'write', slots: [{ slot: 'text' }] }])).toBe('write …');
  });

  it('options are shown up to eight, and a count beyond', () => {
    const letters = [...'ABCDEFGHI'].map((id) => ({ id }));
    expect(optionsShown).toBe(8);
    expect(list([guess(letters.slice(0, 8))])).toBe('guess <A-H>');
    expect(list([guess(letters)])).toBe('guess <9 choices>');
    expect(list([guess(letters)], 9)).toBe('guess <A-I>');
    expect(list([guess(letters.slice(0, 3))], 2)).toBe('guess <3 choices>');
    expect(list([{ name: 'take', label: 'take', slots: [{ slot: 'target', count: 40 }] }])).toBe('take <40 targets>');
  });
});
