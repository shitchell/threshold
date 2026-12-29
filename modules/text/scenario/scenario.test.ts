import { describe, expect, it } from 'vitest';
import { compare, differ, holds } from './judge';
import { parse } from './parse';

describe('parse: the lines of a scenario file', () => {
  const read = parse(
    ['# a note', 'seed 9', 'games hub poke', 'set backlogSize=3', 'ws', 'ada> enter poke   # a note', '  + here: ada (you)', '  bo - score', '  can poke', '  @ ada.score = 1', 'ada! fly away', 'advance 20s', 'restart', ''].join('\n'),
  );

  it('reads the header: the seed, the Games, each setting and ws', () => {
    expect(read).toMatchObject({ seed: 9, games: ['hub', 'poke'], set: { backlogSize: '3' }, ws: true, at: { games: 3, set: 4 } });
  });

  it('reads each step with its line in the file and without its note', () => {
    expect('steps' in read ? read.steps.map(({ line, kind, text }) => [line, kind, text]) : read).toEqual([
      [6, 'command', 'ada> enter poke'],
      [11, 'command', 'ada! fly away'],
      [12, 'advance', 'advance 20s'],
      [13, 'restart', 'restart'],
    ]);
    expect('steps' in read ? read.steps.slice(0, 2) : read).toMatchObject([
      { name: 'ada', accepted: true, command: 'enter poke' },
      { name: 'ada', accepted: false, command: 'fly away' },
    ]);
  });

  it('reads the assertions under a step, each of its kind, and counts them', () => {
    expect('steps' in read ? read.steps[0]?.asserts : read).toEqual([
      { line: 7, text: '+ here: ada (you)', kind: 'shown', sign: '+', words: 'here: ada (you)' },
      { line: 8, text: 'bo - score', kind: 'shown', to: 'bo', sign: '-', words: 'score' },
      { line: 9, text: 'can poke', kind: 'can', command: 'poke' },
      { line: 10, text: '@ ada.score = 1', kind: 'truth', subject: 'ada.score', operator: '=', expected: '1' },
    ]);
    expect(read).toMatchObject({ asserts: 4 });
  });

  it('gives a file with no header seed 1, every Game, no setting and no ws', () => {
    const plain = parse('ada> look\n  + here');
    expect(plain).toMatchObject({ seed: 1, set: {}, ws: false });
    expect('games' in plain).toBe(false);
  });

  it.each([
    ['a line it does not know', 'ada> look\nada looks', 2],
    ['a header after the first step', 'ada> look\nseed 3', 2],
    ['an assertion above the first step', 'seed 3\n\n  + here', 3],
    ['can under a line that is no traveler’s command', 'ada> look\nadvance 20s\n  can look', 3],
    ['a ~ that is no regular expression', 'ada> look\n  ~ here (', 2],
  ])('refuses %s, with its line', (_what, text, line) => {
    expect(parse(text)).toMatchObject({ line, refused: expect.any(String) });
  });
});

describe('holds: what was shown, against + text, - text and ~ regex', () => {
  const shown = ['score 0 → 1', 'commands: look · poke'];

  it.each([
    ['+', 'score 0', true],
    ['+', 'score 1', false],
    ['-', 'score 1', true],
    ['-', 'score 0', false],
    ['~', 'score \\d → [1-9]', true],
    ['~', '^score 1', false],
  ] as const)('%s %s: %s', (sign, words, held) => {
    expect(holds(shown, sign, words)).toBe(held);
  });
});

describe('compare: a value the server holds, against what an @ line writes', () => {
  it.each([
    [2, '=', '2', true],
    [2, '=', '3', false],
    ['playing', '=', 'playing', true],
    [true, '=', 'true', true],
    [2, '!=', '2', false],
    [2, '!=', '3', true],
    [3, '>', '2', true],
    [2, '>', '2', false],
    [10, '>', '9', true],
    [1, '<', '2', true],
    [2, '<', '2', false],
    ['two', '>', '1', false],
    [['apple', 'coin'], 'has', 'apple', true],
    [['coin'], 'has', 'apple', false],
    [[{ id: 'apple-3', type: 'apple' }], 'has', 'apple', true],
    [[{ id: 'apple-3', type: 'apple' }], 'has', 'apple-3', true],
    [{ apple: 2 }, 'has', 'apple', true],
    [['coin'], 'lacks', 'apple', true],
    [['apple'], 'lacks', 'apple', false],
  ] as const)('%j %s %s: %s', (value, operator, expected, held) => {
    expect(compare(value, operator, expected)).toBe(held);
  });
});

describe('differ: where the transcript through real processes parts from the one made in one process', () => {
  it('finds nothing where they are line for line the same', () => {
    expect(differ(['ada> poke', '  | score 0 → 1'], ['ada> poke', '  | score 0 → 1'])).toBeUndefined();
  });

  it('gives the first line that differs', () => {
    expect(differ(['ada> poke', '  | score 0 → 1', 'x'], ['ada> poke', '  | score 0 → 2', 'y'])).toBe(1);
  });

  it('gives the first line one of them lacks', () => {
    expect(differ(['ada> poke'], ['ada> poke', '  | score 0 → 1'])).toBe(1);
  });
});
