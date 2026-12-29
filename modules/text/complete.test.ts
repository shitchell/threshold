import { describe, expect, it } from 'vitest';
import type { Command } from '../shared/commands';
import { complete } from './complete';

const commands: Command[] = [
  { name: 'look', label: 'look', slots: [] },
  { name: 'poke', label: 'poke', slots: [] },
  { name: 'leave', label: 'leave', slots: [] },
  {
    name: 'enter',
    label: 'enter',
    slots: [
      { slot: 'target', options: [{ id: 'trivia' }, { id: 'poke' }, { id: 'ZKKD' }] },
      { slot: 'choice', options: [{ id: 'watch' }], optional: true },
    ],
  },
  { name: 'pick-up', label: 'pick up', slots: [{ slot: 'target', count: 40 }] },
];

describe('what Tab offers for a line typed so far, from the command list', () => {
  it('the start of a command: the commands that begin so, and the part of the line they complete', () => {
    expect(complete('l', commands)).toEqual([['look', 'leave'], 'l']);
    expect(complete('po', commands)).toEqual([['poke'], 'po']);
  });

  it('nothing typed: every command’s first word, once each', () => {
    expect(complete('', commands)).toEqual([['look', 'poke', 'leave', 'enter', 'pick'], '']);
  });

  it('after a command: the options of its next slot that begin with what is typed, whatever the case', () => {
    expect(complete('enter ', commands)).toEqual([['trivia', 'poke', 'ZKKD'], '']);
    expect(complete('enter zk', commands)).toEqual([['ZKKD'], 'zk']);
    expect(complete('enter poke ', commands)).toEqual([['watch'], '']);
  });

  it('a command of two words is completed word by word', () => {
    expect(complete('pick ', commands)).toEqual([['up'], '']);
  });

  it('offers nothing where nothing fits: no such command, a slot that lists no options, a word too many', () => {
    expect(complete('dance', commands)).toEqual([[], 'dance']);
    expect(complete('pick up ', commands)).toEqual([[], '']);
    expect(complete('look ', commands)).toEqual([[], '']);
  });
});
