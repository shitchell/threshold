import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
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

describe('threshold check --fixtures', () => {
  const folder = join(root, 'tests/fixtures/games');
  const held = readdirSync(folder).filter((id) => existsSync(join(folder, id, 'game.ts'))).sort();
  const reply = check('--fixtures');
  const of = (id: string): string => reply.lines.find((line) => line.startsWith(`${id} · `)) ?? '';
  /** The six answers as the table of that one fixture prints them, with where each came from cut away. */
  const table = (id: string): string => answers(check(join('tests/fixtures/games', id)).lines).trim().split(/ {2,}/)[0] ?? '';

  it('prints one line for each Game that the folder tests/fixtures/games holds, by its id, and one line more', () => {
    expect(held.length).toBeGreaterThan(40);
    expect(reply.lines.slice(0, -1).map((line) => line.split(' · ')[0])).toEqual(held);
  });

  it('says of each the six answers that its own table says, in the same words and order', () => {
    for (const id of ['gallery', 'round-falls', 'wrote-vitality']) {
      expect(table(id), id).toMatch(/^enter \S.* · exit \S.* · eliminate \S.* · acquire \S.* · vitality \S.* · resolve \S/);
      expect(of(id), id).toContain(`${id} · ${table(id)} · lays `);
    }
  });

  it('says what the world of gallery lays by id, a lantern, and that it is the item lantern', () => {
    expect(of('gallery')).toContain(' · lays lantern (item lantern) · ');
  });

  it('names a thing by the id its Game gave it, and beside it the id of the item it is', () => {
    expect(of('range')).toContain('spare (item apple), third (item apple), lantern (item lantern)');
  });

  it('says of a Game whose world lays nothing that it lays nothing', () => {
    expect(of('hearts')).toContain(' · lays nothing · ');
  });

  it('says of a Game of rounds with a poll that it asks polls, and of a Game with none that it asks no polls', () => {
    expect(of('round-falls')).toMatch(/ · asks polls$/);
    expect(of('gallery')).toMatch(/ · asks no polls$/);
    expect(of('round-unprintable')).toMatch(/ · lays nothing · asks polls$/);
  });

  it('lists a Game that does not load as refused, with its code and its first reason, as the check of that folder does', () => {
    const alone = check(join('tests/fixtures/games', 'oddments')).lines[0] ?? '';
    expect(alone).toContain('oddments · REFUSED unknown-name · world.things.whistle.item');
    expect(of('oddments')).toBe(alone);
    expect(of('sealed-door')).toContain('sealed-door · REFUSED no-spine · ');
    expect(of('sealed-door')).not.toContain('lays');
  });

  it('ends with the count: how many fixture Games, and how many of them it listed as refused', () => {
    const refused = reply.lines.slice(0, -1).filter((line) => / · REFUSED \S+ · /.test(line));
    expect(refused.length).toBeGreaterThan(0);
    expect(reply.lines.at(-1)).toBe(`${held.length} fixture Games · ${refused.length} refused`);
  });

  it('exits 0: the list was made, whatever it lists', () => {
    expect(reply.code).toBe(0);
  });

  it('reads the settings of --set as every form of check does: a fixture that loads by default is refused under requireWrittenCore', () => {
    const strict = check('--fixtures', '--set', 'requireWrittenCore=true');
    expect(of('lobby')).toContain(' · lays ');
    expect(strict.lines.find((line) => line.startsWith('lobby · '))).toContain('lobby · REFUSED core-unwritten · ');
    expect(strict.code).toBe(0);
  });

  it('takes no Game by name: a name beside it is a misuse that says so, with exit code 2', () => {
    const named = check('--fixtures', 'gallery');
    expect(named.code).toBe(2);
    expect(named.lines).toHaveLength(1);
    expect(named.lines[0]).toMatch(/usage: threshold check .*--fixtures.* · --fixtures lists every fixture Game/);
  });
});

describe('threshold check, in the forms it had before --fixtures', () => {
  it('prints for the folders of the fixtures what it printed: a line each that begins with the verdict, then the count of accepted and refused, and exit code 1', () => {
    const reply = check(join('tests/fixtures/games', 'gallery'), join('tests/fixtures/games', 'oddments'));
    expect(reply.lines).toHaveLength(3);
    expect(reply.lines[0]).toBe('gallery · ACCEPTED · spine hall · players 1–8 · Room kept until empty');
    expect(reply.lines[1]).toContain('oddments · REFUSED unknown-name · ');
    expect(reply.lines[2]).toBe('1 accepted · 1 refused');
    expect(reply.code).toBe(1);
  });
});
