import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { world } from '../../../tests/support/in-process';

/**
 * No test of this file asserts a time. The bound of each is what ends a test that hangs, and it is wide: what runs
 * beside the file slows a test and does not reach it. Alone, the slowest of them takes a second.
 */
vi.setConfig({ testTimeout: 120_000 });

const root = fileURLToPath(new URL('../../..', import.meta.url));

/** One real call of `threshold check`, made at the root of the tree: its exit code and every line it printed. */
function check(...args: string[]): { code: number | null; lines: string[] } {
  const reply = spawnSync(join(root, 'bin/threshold'), ['check', ...args], { cwd: root, encoding: 'utf8' });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

const seven = ['hub', 'party-prompt', 'party-prompt-family', 'text-adventure', 'text-adventure-barrow', 'trivia', 'trivia-hearts'];

/** The line that holds the six answers. */
const answers = (lines: string[]): string => lines.find((line) => line.includes('enter ')) ?? '';

describe('threshold check, with no Game named', () => {
  const reply = check();

  it('prints one line for each of the seven Games, each accepted', () => {
    const games = reply.lines.slice(0, -1);
    expect(games.map((line) => line.split(' · ')[0])).toEqual(seven);
    expect(games.filter((line) => line.includes(' · ACCEPTED · spine '))).toHaveLength(7);
  });

  it('ends with the count: 7 accepted, 0 refused', () => {
    expect(reply.lines.at(-1)).toContain('7 accepted · 0 refused');
  });

  it('exits 0', () => {
    expect(reply.code).toBe(0);
  });
});

describe('threshold check trivia', () => {
  const reply = check('trivia');

  it('accepts it under rounds, for 2 to 8 players', () => {
    expect(reply.lines[0]).toContain('trivia · ACCEPTED · spine rounds · players 2–8');
  });

  it('prints the six answers of rounds', () => {
    expect(answers(reply.lines)).toContain('enter lobby · exit leave · eliminate na · acquire na · vitality na · resolve by score');
  });

  it('marks all six as from rounds', () => {
    expect(answers(reply.lines)).toContain('all six from rounds');
  });

  it('exits 0', () => {
    expect(reply.code).toBe(0);
  });
});

describe('threshold check trivia-hearts', () => {
  const reply = check('trivia-hearts');

  it('answers eliminate with spectate', () => {
    expect(answers(reply.lines)).toContain('eliminate spectate');
  });

  it('marks vitality as from core', () => {
    expect(answers(reply.lines)).toContain('vitality from core');
  });
});

describe('threshold check hub', () => {
  const reply = check('hub');

  it('accepts a Game whose exchange a later milestone builds', () => {
    expect(reply.lines[0]).toContain('hub · ACCEPTED · spine hall');
    expect(reply.code).toBe(0);
  });

  it('warns that exchange is built later, naming the milestone', () => {
    const warning = reply.lines.find((line) => line.includes('built-later')) ?? '';
    expect(warning).toContain('exchange');
    expect(warning).toContain('M5');
  });
});

describe('threshold check, given a text Game that leaves vitality unwritten', () => {
  const reply = check('tests/fixtures/refused/core-unwritten/no-vitality');

  it('refuses it as core-unwritten, naming vitality', () => {
    expect(reply.lines[0]).toContain('no-vitality · REFUSED core-unwritten · vitality:');
  });

  it('says what to write', () => {
    expect(reply.lines[0]).toContain("write core.vitality: 'na' or 'health'");
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, given the same text Game with vitality written', () => {
  const reply = check('tests/fixtures/games/wrote-vitality');

  it('accepts it, with vitality from core', () => {
    expect(reply.lines[0]).toContain('wrote-vitality · ACCEPTED · spine text');
    expect(answers(reply.lines)).toContain('vitality from core');
  });

  it('exits 0', () => {
    expect(reply.code).toBe(0);
  });
});

describe('threshold check, given a Game that uses deck()', () => {
  const reply = check('tests/fixtures/refused/not-built/uses-deck');

  it('refuses it as not-built, naming deck()', () => {
    expect(reply.lines[0]).toContain('uses-deck · REFUSED not-built · deck()');
  });

  it('names its trigger', () => {
    expect(reply.lines[0]).toContain('the first card Game');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, given a Game whose state holds a function', () => {
  const reply = check('tests/fixtures/refused/bad-shape/state-holds-a-function');

  it('refuses it as bad-shape, naming where in the state the function is', () => {
    expect(reply.lines[0]).toContain('state-holds-a-function · REFUSED bad-shape · ');
    expect(reply.lines[0]).toContain('state.bump');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, given every refused fixture', () => {
  const folder = join(root, 'tests/fixtures/refused');
  const codes = readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const fixtures = codes.flatMap((code) => readdirSync(join(folder, code)).map((name) => ({ code, name })));
  const reply = check(...fixtures.map(({ code, name }) => `tests/fixtures/refused/${code}/${name}`));

  it('has a fixture for each of the four codes the plan names', () => {
    expect(codes).toEqual(expect.arrayContaining(['no-spine', 'core-unwritten', 'not-built', 'contradiction']));
  });

  it('refuses each with the code of its folder', () => {
    const expected = fixtures.map(({ code, name }) => `${name} · REFUSED ${code} ·`);
    expect(reply.lines.slice(0, -1).map((line, at) => line.startsWith(expected[at] ?? 'no fixture'))).toEqual(fixtures.map(() => true));
  });

  it('counts them all as refused', () => {
    expect(reply.lines.at(-1)).toContain(`0 accepted · ${fixtures.length} refused`);
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, with requireWrittenCore set', () => {
  const reply = check('trivia', '--set', 'requireWrittenCore=true');

  it('refuses a Game that leaves its answers to its spine', () => {
    expect(reply.lines[0]).toContain('trivia · REFUSED core-unwritten · enter:');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, given a word that is no Game', () => {
  const reply = check('trivai');

  it('exits 2', () => {
    expect(reply.code).toBe(2);
  });

  it('names the nearest Game', () => {
    expect(reply.lines.join(' ')).toContain('did you mean trivia?');
  });
});

describe('threshold check, given a setting it does not have', () => {
  const reply = check('trivia', '--set', 'requireWritenCore=true');

  it('exits 2, naming the nearest setting', () => {
    expect(reply.code).toBe(2);
    expect(reply.lines.join(' ')).toContain('did you mean requireWrittenCore?');
  });
});

describe('threshold check, as one call of the text client like any other', () => {
  it('has the lines it printed counted by threshold usage', async () => {
    const { threshold } = world();
    const checked = await threshold('check', 'trivia');
    const used = await threshold('usage');
    expect(checked.lines.length).toBeGreaterThan(1);
    expect(used.lines[0]).toContain(`check×1 · median ${checked.lines.length} lines`);
  });

  it('has the one line of a misuse counted too', async () => {
    const { threshold } = world();
    const misused = await threshold('check', '--carrying');
    const used = await threshold('usage');
    expect(misused.code).toBe(2);
    expect(misused.lines).toHaveLength(1);
    expect(misused.lines[0]).toContain('usage: threshold check');
    expect(used.lines[0]).toContain('check×1 · median 1 lines');
  });
});

describe('threshold check trivia --carrying apple,pistol', () => {
  const reply = check('trivia', '--carrying', 'apple,pistol');
  const line = (item: string): string => reply.lines.find((each) => each.trimStart().startsWith(`${item} `)) ?? '';

  it('says what an apple means there by a dry run: consume, for example guesses +1, during guess, once a round', () => {
    expect(line('apple')).toMatch(/^\s+apple\s+consume → for example: guesses \+1/);
    expect(line('apple')).toContain('during guess');
    expect(line('apple')).toContain('once a round');
  });

  it('says what a pistol means there: shoot at a card, whose material decides', () => {
    expect(line('pistol')).toMatch(/^\s+pistol\s+shoot <card> → /);
    expect(line('pistol')).toContain('glass shatters');
  });

  it('prints the metrics of the Game, and how many names it resolved', () => {
    const metrics = reply.lines.find((each) => each.trimStart().startsWith('metrics ')) ?? '';
    expect(metrics).toContain('metrics trivia:guesses budget 1/round · score');
    expect(metrics).toMatch(/names [1-9]\d* resolved, 0 unresolved · 0 warnings/);
  });

  it('prints the door: nothing to gain or lose, and health does not matter', () => {
    const door = reply.lines.find((each) => each.trimStart().startsWith('door ')) ?? '';
    expect(door).toContain('2–8 players');
    expect(door).toContain('Nothing to gain or lose');
    expect(door).toContain('Health does not matter here');
  });

  it('exits 0', () => {
    expect(reply.code).toBe(0);
  });

  it('carrying nothing, prints no item line', () => {
    expect(check('trivia').lines.some((each) => each.includes('consume'))).toBe(false);
  });

  it('refuses an item the library does not hold as a misuse, naming the nearest', () => {
    const typo = check('trivia', '--carrying', 'aple');
    expect(typo.code).toBe(2);
    expect(typo.lines.join(' ')).toContain('did you mean apple?');
  });
});

describe('threshold check trivia-hearts, whose cue names a sound', () => {
  const reply = check('trivia-hearts');

  it('accepts it, with a warning that the sound sad-trombone was not found and falls back', () => {
    expect(reply.lines[0]).toContain('trivia-hearts · ACCEPTED');
    const warning = reply.lines.find((each) => each.includes('sad-trombone')) ?? '';
    expect(warning).toContain('warning');
    expect(warning).toContain('not found');
    expect(warning).toContain('falls back');
    expect(reply.code).toBe(0);
  });

  it('says on its door that health matters there, on a ceiling of 3, and is borrowed', () => {
    const door = reply.lines.find((each) => each.trimStart().startsWith('door ')) ?? '';
    expect(door).toContain('3');
    expect(door).toContain('borrowed');
  });
});

describe('threshold check, given a Game that lays an item the library does not hold', () => {
  const reply = check('tests/fixtures/refused/unknown-name/item-typo');

  it('refuses it as unknown-name, naming the nearest id', () => {
    expect(reply.lines[0]).toContain('item-typo · REFUSED unknown-name');
    expect(reply.lines[0]).toContain('aple');
    expect(reply.lines[0]).toContain('did you mean apple?');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, of each of the seven Games by itself', () => {
  const replies = seven.map((id) => ({ id, reply: check(id) }));

  it('accepts each, and prints its six answers and a door card for it', () => {
    for (const { id, reply } of replies) {
      expect(reply.code, id).toBe(0);
      expect(reply.lines[0], id).toContain(`${id} · ACCEPTED · spine `);
      expect(answers(reply.lines), id).toMatch(/enter \S.* · exit \S.* · eliminate \S.* · acquire \S.* · vitality \S.* · resolve \S/);
      expect(reply.lines.find((each) => each.trimStart().startsWith('door ')) ?? '', id).toMatch(/door\s+\S.*players\. .*ealth/);
    }
  });
});
