import { describe, expect, it } from 'vitest';
import type { Option } from '../shared/commands';
import { travelerId } from '../shared/ids';
import { messages } from '../shared/wire';
import { matched } from './send';

const ada: Option = { id: travelerId('ada'), name: 'ada' };
const statue: Option = { id: 'ada' };
const target = [{ slot: 'target', options: [ada, statue] }];
/** A command list as a surface is sent it, with a listed command and a hidden one whose slot holds a traveler and a thing called the same. */
const sent = (wordNamingBoth: string) =>
  messages.commands.parse({
    type: 'commands',
    rev: 1,
    wordNamingBoth,
    commands: [{ name: 'poke', label: 'poke', slots: target }],
    hidden: [{ name: 'prod', label: 'prod', slots: target, reason: { kind: 'not-now' } }],
  });

describe('a typed line against the command list a surface was sent', () => {
  it('takes a word that names both a traveler and a thing as that list says, in a listed command and in a hidden one', () => {
    expect(matched('poke ada', sent('thing'))).toEqual({ act: { name: 'poke', target: 'ada' } });
    expect(matched('poke ada', sent('traveler'))).toEqual({ act: { name: 'poke', target: travelerId('ada') } });
    expect(matched('poke ada', sent('refused'))).toMatchObject({ refusal: { kind: 'both', word: 'ada' } });
    expect(matched('prod ada', sent('thing'))).toEqual({ act: { name: 'prod', target: 'ada' } });
    expect(matched('prod ada', sent('traveler'))).toEqual({ act: { name: 'prod', target: travelerId('ada') } });
  });

  it('sends a marked word that names none of the targets listed as the id its mark names, for the server to say what is there', () => {
    for (const both of ['refused', 'thing', 'traveler']) {
      expect(matched('poke @ghost', sent(both))).toEqual({ act: { name: 'poke', target: travelerId('ghost') } });
      expect(matched('poke %door', sent(both))).toEqual({ act: { name: 'poke', target: 'door' } });
      expect(matched('poke door', sent(both))).toEqual({ act: { name: 'poke', target: 'door' } });
    }
  });
});
