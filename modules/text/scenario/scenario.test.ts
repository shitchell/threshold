import { describe, expect, it } from 'vitest';
import { inOneProcess } from './drivers';
import { compare, differ, holds } from './judge';
import { parse } from './parse';
import { play } from './play';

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

  it('reads a backslash and a hash as a hash that starts no note: in a command, where it begins one, and in an assertion', () => {
    const marked = parse(['ada! poke \\#2   # a note', '  + \\#2 is too much # a note', 'ada! \\#yolo', 'ada> say a\\\\#b c#d', ''].join('\n'));
    expect('steps' in marked ? marked.steps.map(({ text, ...step }) => [text, 'command' in step ? step.command : step.kind]) : marked).toEqual([
      ['ada! poke #2', 'poke #2'],
      ['ada! #yolo', '#yolo'],
      ['ada> say a\\#b c#d', 'say a\\#b c#d'],
    ]);
    expect('steps' in marked ? marked.steps[0]?.asserts : marked).toEqual([{ line: 2, text: '+ #2 is too much', kind: 'shown', sign: '+', words: '#2 is too much' }]);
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
    [{ apple: 2 }, 'lacks', 'coin', true],
    [1, 'lacks', '2', false],
    [1, 'has', '1', false],
    ['poke', 'lacks', 'x', false],
    [null, 'lacks', 'x', false],
    [[{ name: 'ada', values: { coins: 1 } }], '=', '[{"name":"ada","values":{"coins":1}}]', true],
    [[{ name: 'ada' }], '=', '[{"name":"bo"}]', false],
    [[1, 2], '!=', '[1,2]', false],
    [[1, 2], '!=', '1', true],
    [{ apple: 2 }, '=', '{"apple":2}', true],
  ] as const)('%j %s %s: %s', (value, operator, expected, held) => {
    expect(compare(value, operator, expected)).toBe(held);
  });
});

describe('play: a call the runner makes to read for an assertion, where that call fails', () => {
  const unreached = { code: 2, lines: ['cannot connect: no server is there'] };

  /** Plays the text on the real server with the real text client, in one process — but each `failing` call ends as one that reached no server. `sent` takes the name of each call made. */
  async function played(text: string, failing: string, sent: string[] = []) {
    const scenario = parse(text);
    if ('refused' in scenario) throw new Error(scenario.refused);
    const driver = await inOneProcess(scenario);
    try {
      const client: typeof driver.client = (name = '', ...args) => {
        sent.push(name);
        return name === failing ? Promise.resolve(unreached) : driver.client(name, ...args);
      };
      return await play(scenario, { ...driver, client });
    } finally {
      await driver.end();
    }
  }

  it.each([
    ['bo - text, where the wait that reads for bo does not end as a wait ends', 'wait', 'bo - score', 'but what bo would be shown next could not be read: "cannot connect: no server is there"'],
    ['cannot, where the look that reads the command list does not exit 0', 'look', 'cannot fly', 'but the command list of ada could not be read: "cannot connect: no server is there"'],
  ])('%s: the line fails, and the play ends there — the line under it is not read, and one line was left', async (_what, failing, line, why) => {
    const sent: string[] = [];
    const { failures, stopped, asserts } = await played(`games hub poke\nbo> enter poke\nada> enter poke\n  ${line}\n  ${line}\n`, failing, sent);
    expect(failures).toEqual([{ line: 4, what: `${line}   ${why}` }]);
    expect(stopped).toEqual({ line: 4, left: 1 });
    expect(asserts).toBe(1);
    expect(sent.filter((name) => name === failing)).toHaveLength(1);
  });
});

describe('play: a command whose call got no answer of the server', () => {
  it('ends the play at that line, and sends no line after it: a file whose server is silent costs one deadline, not one a line', async () => {
    const scenario = parse('games hub poke\nada> enter poke\nada> poke\nbo> enter poke\n');
    if ('refused' in scenario) throw new Error(scenario.refused);
    const driver = await inOneProcess(scenario);
    const sent: string[] = [];
    try {
      const { failures, stopped } = await play(scenario, {
        ...driver,
        client: (...args) => {
          sent.push(args.join(' '));
          return Promise.resolve({ code: 2, lines: ['No answer from the server within 30s.'] });
        },
      });
      expect(sent).toEqual(['do --as ada enter poke']);
      expect(failures).toEqual([{ line: 2, what: 'ada> enter poke   could not be sent: "No answer from the server within 30s."' }]);
      expect(stopped).toEqual({ line: 2, left: 2 });
    } finally {
      await driver.end();
    }
  });
});

describe('play: the lines that were not played', () => {
  /** Plays the text on the real server with the real text client, in one process, as far as the line `until`. */
  async function playedTo(until?: number) {
    const scenario = parse('games hub poke\nada> enter poke\nada> overspend\n  + No coins left\nada> poke\n  + score 0 → 1\nada> poke\n');
    if ('refused' in scenario) throw new Error(scenario.refused);
    const driver = await inOneProcess(scenario);
    try {
      return await play(scenario, driver, until);
    } finally {
      await driver.end();
    }
  }

  it('are the steps and the assertions after the line the play ended at: four, after a command at line 3 that was refused', async () => {
    const { failures, stopped, steps, asserts } = await playedTo();
    expect(failures.map(({ line }) => line)).toEqual([3]);
    expect(stopped).toEqual({ line: 3, left: 4 });
    expect([steps, asserts]).toEqual([2, 0]);
  });

  it('are counted only as far as the line the play was to go to: two, where that is line 5', async () => {
    expect((await playedTo(5)).stopped).toEqual({ line: 3, left: 2 });
  });

  it('are none where the play was to go no further than the line it ended at', async () => {
    expect((await playedTo(3)).stopped).toEqual({ line: 3, left: 0 });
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
