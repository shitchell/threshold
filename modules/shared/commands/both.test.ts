import { describe, expect, it } from 'vitest';
import { travelerId } from '../ids';
import { messages } from '../wire';
import { say, type Viewer } from '../words';
import { list, match, refusals, type Both, type Command, type Option } from './index';

const viewer: Viewer = { units: 'metric' };

/** A traveler as a slot holds them: the id of their thing, and their name. */
const traveler = (name: string): Option => ({ id: travelerId(name), name });
const ada = traveler('ada');
const bo = traveler('bo');
/** A thing whose id is the word a traveler is called. */
const statue: Option = { id: 'ada' };
const lamp: Option = { id: 'lamp-1', name: 'lamp' };
const poke = (options: Option[], own: Option[] = []): Command => ({ name: 'poke', label: 'poke', slots: [{ slot: 'target', options, own }] });
const here = [poke([ada, bo, statue, lamp])];
const each: Both[] = ['refused', 'thing', 'traveler'];
const at = (id: string) => ({ act: { name: 'poke', target: id } });

/** What the text client prints for a line that matched nothing. */
async function refused(line: string, commands: Command[], both?: Both): Promise<string> {
  const result = match(line, commands, both);
  if (!('refusal' in result)) throw new Error(`"${line}" was matched`);
  return (await say('command', result.refusal.kind, result.refusal, viewer)).join('\n');
}

describe('one typed word that names both a traveler and another thing the slot could take', () => {
  it('is refused where nothing says otherwise, and the refusal prints the form that types each: @ada the traveler, %ada the thing', async () => {
    expect(match('poke ada', here)).toEqual({ refusal: { kind: 'both', word: 'ada', travelers: [ada], things: [statue] } });
    expect(match('poke ada', here, 'refused')).toEqual(match('poke ada', here));
    const said = await refused('poke ada', here);
    expect(said).toContain('@ada');
    expect(said).toContain('%ada');
    expect(said).not.toContain('\u001f');
    expect(refusals).toContain('both');
  });

  it('is the thing where the setting says the thing is meant, and the traveler where it says the traveler is', () => {
    expect(match('poke ada', here, 'thing')).toEqual(at('ada'));
    expect(match('poke ada', here, 'traveler')).toEqual(at(travelerId('ada')));
  });

  it('names both whichever way it names each — a thing by its name or by its letter — and the form printed for the thing is its id', async () => {
    const called = [poke([ada, { id: 'statue-1', name: 'Ada' }])];
    expect(match('poke ada', called)).toEqual({ refusal: { kind: 'both', word: 'ada', travelers: [ada], things: [{ id: 'statue-1', name: 'Ada' }] } });
    expect(await refused('poke ada', called)).toContain('%statue-1');
    expect(match('poke ada', called, 'thing')).toEqual(at('statue-1'));
    expect(match('poke ada', called, 'traveler')).toEqual(at(travelerId('ada')));
    const lettered = [poke([traveler('B'), { id: 'bee', name: 'Bee', letter: 'B' }])];
    expect(match('poke b', lettered)).toMatchObject({ refusal: { kind: 'both', things: [{ id: 'bee' }] } });
    expect(match('poke b', lettered, 'thing')).toEqual(at('bee'));
  });

  it('among several things takes the one the strongest way names, as a slot of things alone does', () => {
    const two = [poke([ada, { id: 'statue-1', name: 'ada' }, statue])];
    expect(match('poke ada', two)).toMatchObject({ refusal: { kind: 'both', things: [statue] } });
    expect(match('poke ada', two, 'thing')).toEqual(at('ada'));
    const twins = [poke([ada, { id: 'statue-1', name: 'ada' }, { id: 'statue-2', name: 'ada' }])];
    expect(match('poke ada', twins, 'thing')).toMatchObject({ refusal: { kind: 'ambiguous', candidates: [{ id: 'statue-1' }, { id: 'statue-2' }] } });
    expect(match('poke ada', twins, 'traveler')).toEqual(at(travelerId('ada')));
  });

  it('a word that names one of the two alone is taken as it was, whatever the setting; so is a start that could be either, which is ambiguous', () => {
    for (const both of each) {
      expect(match('poke bo', here, both)).toEqual(at(travelerId('bo')));
      expect(match('poke lamp', here, both)).toEqual(at('lamp-1'));
      expect(match('poke a', [poke([ada, { id: 'adze' }])], both)).toMatchObject({ refusal: { kind: 'ambiguous' } });
    }
  });
});

describe('a mark in front of a word', () => {
  it('types the traveler of that name with @ and the thing of that id with %, whatever the setting and the case', () => {
    for (const both of each) {
      expect(match('poke @ada', here, both)).toEqual(at(travelerId('ada')));
      expect(match('poke @ADA', here, both)).toEqual(at(travelerId('ada')));
      expect(match('poke %ada', here, both)).toEqual(at('ada'));
      expect(match('poke @bo', here, both)).toEqual(at(travelerId('bo')));
      expect(match('poke %lamp-1', here, both)).toEqual(at('lamp-1'));
    }
  });

  it('names a thing as a bare word does, outright — by id first, then by name, by letter — and never a traveler; and never by a start', () => {
    const called = [poke([ada, { id: 'statue-1', name: 'ada' }, { id: 'card-1', name: 'Bee', letter: 'B' }, lamp])];
    expect(match('poke %ada', called)).toEqual(at('statue-1'));
    expect(match('poke %b', called)).toEqual(at('card-1'));
    expect(match('poke %lamp', called)).toEqual(at('lamp-1'));
    expect(match('poke %la', called)).toMatchObject({ refusal: { kind: 'unknown', word: '%la', expected: 'target' } });
    expect(match('poke @ad', called)).toMatchObject({ refusal: { kind: 'unknown', word: '@ad', expected: 'target' } });
  });

  it('names nothing of the other sort: @ with a word only a thing is called, or % with one only a traveler is, is no target', () => {
    expect(match('poke @lamp', here)).toMatchObject({ refusal: { kind: 'unknown', word: '@lamp', expected: 'target' } });
    expect(match('poke %bo', here)).toMatchObject({ refusal: { kind: 'unknown', word: '%bo', expected: 'target' } });
  });

  it('works in any slot that lists its options: an item, a target, a choice', () => {
    const give: Command = {
      name: 'give',
      label: 'give',
      slots: [
        { slot: 'item', options: [{ id: 'apple-1', name: 'apple' }, { id: 'pear-1', name: 'pear' }] },
        { slot: 'target', options: [ada, statue] },
        { slot: 'choice', options: [{ id: 'gently' }, { id: 'hard' }] },
      ],
    };
    expect(match('give %apple-1 @ada %gently', [give])).toEqual({ act: { name: 'give', item: 'apple-1', target: travelerId('ada'), choice: 'gently' } });
    expect(match('give pear %ada hard', [give])).toEqual({ act: { name: 'give', item: 'pear-1', target: 'ada', choice: 'hard' } });
    expect(match('give pear ada hard', [give])).toMatchObject({ refusal: { kind: 'both', word: 'ada' } });
  });

  it('in a slot that lists only how many there are, is sent as the id it names — the id of the traveler, or the thing as typed — and free text is left as it was typed', () => {
    const take: Command = { name: 'take', label: 'take', slots: [{ slot: 'target', count: 40 }] };
    expect(match('take @ada', [take])).toEqual({ act: { name: 'take', target: travelerId('ada') } });
    expect(match('take %Ada', [take])).toEqual({ act: { name: 'take', target: 'Ada' } });
    expect(match('take ada', [take])).toEqual({ act: { name: 'take', target: 'ada' } });
    expect(match('take @', [take])).toEqual({ act: { name: 'take', target: '@' } });
    const write: Command = { name: 'write', label: 'write', slots: [{ slot: 'text' }] };
    expect(match('write @ada owes %ada', [write])).toEqual({ act: { name: 'write', text: '@ada owes %ada' } });
  });

  it("names the sender's own as a bare word does: it is refused as theirs", () => {
    const cards = [poke([{ id: 'A', name: 'yes' }], [{ id: 'C', name: 'no' }, ada])];
    expect(match('poke %C', cards)).toMatchObject({ refusal: { kind: 'own', word: '%C', option: { id: 'C' } } });
    expect(match('poke @ada', cards)).toMatchObject({ refusal: { kind: 'own', option: { id: travelerId('ada') } } });
    expect(match('poke %A', cards)).toEqual(at('A'));
  });

  it('gives way to nothing: an option whose own words begin with a mark is named by them only where the mark names nothing', () => {
    const home: Option = { id: 'A', name: '@home' };
    expect(match('poke @home', [poke([home, bo])])).toEqual(at('A'));
    expect(match('poke @home', [poke([home, traveler('home')])])).toEqual(at(travelerId('home')));
  });
});

describe('a traveler in a slot, as they are printed', () => {
  const called = [poke([ada, { id: 'statue-1', name: 'ada' }])];

  it('is shown by their mark and name where two options are called the same, never by the id of their thing: in the list, and among the candidates of a word that could be either', async () => {
    expect(list(called)).toBe('poke <@ada|statue-1>');
    expect(await refused('poke ad', called)).toBe('"ad" could be @ada or statue-1.');
    expect(list([poke([ada, lamp])])).toBe('poke <ada|lamp>');
  });

  it('is the nearest word by their name, never by the id of their thing', async () => {
    const said = await refused('poke xada', [poke([ada, lamp])]);
    expect(said).toContain('did you mean ada?');
    expect(said).not.toContain('\u001f');
  });
});

describe('the list a commands message carries off the wire', () => {
  const sent = (rest: object) => ({ type: 'commands', rev: 3, commands: [poke([ada, statue])], ...rest });

  it('says how a word that names both is taken, and the matcher takes it so', () => {
    for (const [both, target] of [['thing', 'ada'], ['traveler', travelerId('ada')]] as const) {
      const message = messages.commands.parse(sent({ wordNamingBoth: both }));
      expect(match('poke ada', message.commands, message.wordNamingBoth)).toEqual(at(target));
    }
    const message = messages.commands.parse(sent({ wordNamingBoth: 'refused' }));
    expect(match('poke ada', message.commands, message.wordNamingBoth)).toMatchObject({ refusal: { kind: 'both' } });
  });

  it('is no commands message without it, or with a value that is none of the three', () => {
    expect(messages.commands.safeParse(sent({})).success).toBe(false);
    expect(messages.commands.safeParse(sent({ wordNamingBoth: 'neither' })).success).toBe(false);
    expect(messages.commands.safeParse(sent({ wordNamingBoth: 'thing' })).success).toBe(true);
  });
});
