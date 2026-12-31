import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const threshold = join(root, 'bin/threshold');
const folder = () => mkdtempSync(join(tmpdir(), 'threshold-'));

/** Two of the characters no terminal shows: U+001F, which begins the id of a traveler's thing, and U+007F. */
const [US, DEL] = ['\u001f', '\u007f'];
/** A control character, but the newline that ends a line. */
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f]/;

interface Reply {
  code: number | null;
  /** Everything the process printed, as it printed it. */
  printed: string;
}

function call(home: string, args: string[]): Reply {
  const reply = spawnSync(threshold, args, { cwd: root, encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, printed: `${reply.stdout}${reply.stderr}` };
}

describe('what bin/threshold prints for a traveler or an agent: a control character in a line is printed as its escape', () => {
  const home = folder();
  const got = {} as Record<'done' | 'json' | 'waited' | 'looked' | 'log', Reply>;

  // Three travelers play the party game as far as its first vote: ada and bo each write an answer that holds U+001F and U+007F, and the vote shows both to all.
  beforeAll(() => {
    call(home, ['up', '--seed', '7', '--clock', 'manual', '--games', 'hub,party-prompt']);
    const [, code = ''] = /lobby ([A-Z]{4}) /.exec(call(home, ['do', '--as', 'ada', 'enter party-prompt']).printed) ?? [];
    call(home, ['do', '--as', 'bo', `enter ${code}`]);
    call(home, ['do', '--as', 'cy', `enter ${code}`]);
    call(home, ['do', '--as', 'ada', 'start']);
    got.done = call(home, ['do', '--as', 'ada', `write no${US}t ag${DEL}ain`]);
    got.json = call(home, ['do', '--as', 'bo', '--json', `write ru${US}n${DEL}`]);
    call(home, ['do', '--as', 'cy', 'write who']);
    got.waited = call(home, ['wait', '--as', 'bo', '--timeout', '0s']);
    got.looked = call(home, ['look', '--as', 'bo']);
    got.log = call(home, ['inspect', 'log', code, '--last', '3']);
  }, 240_000);

  afterAll(() => void call(home, ['down']));

  it('do: the reply names what ada wrote, each control character as six characters to read; exit code 0', () => {
    expect(got.done.printed).toContain('no\\u001ft ag\\u007fain');
    expect(got.done.printed).not.toMatch(CONTROL);
    expect(got.done.code).toBe(0);
  });

  it('wait: what bo is shown of the vote holds both answers so; exit code 0', () => {
    expect(got.waited.printed).toContain('no\\u001ft ag\\u007fain');
    expect(got.waited.printed).toContain('ru\\u001fn\\u007f');
    expect(got.waited.printed).not.toMatch(CONTROL);
    expect(got.waited.code).toBe(0);
  });

  it('look: the view holds both answers so, and nothing else of a line changes; exit code 0', () => {
    expect(got.looked.printed).toContain('no\\u001ft ag\\u007fain');
    expect(got.looked.printed).not.toMatch(CONTROL);
    expect(got.looked.printed).toMatch(/^ROUND 1 of 3 · vote · /m);
    expect(got.looked.code).toBe(0);
  });

  it('inspect log: the units that took the answers hold them so; exit code 0', () => {
    expect(got.log.printed).toContain('no\\u001ft ag\\u007fain');
    expect(got.log.printed).toContain('ru\\u001fn\\u007f');
    expect(got.log.printed).not.toMatch(CONTROL);
    expect(got.log.code).toBe(0);
  });

  it('do --json is as it was: each line is a wire message as JSON writes it — U+001F as its escape there, U+007F as it is', () => {
    expect(got.json.printed).toContain(`ru\\u001fn${DEL}`);
    expect(got.json.printed).not.toContain('\\u007f');
    const messages = got.json.printed.trimEnd().split('\n').map((line) => JSON.parse(line) as unknown);
    expect(JSON.stringify(messages)).toContain(JSON.stringify(`ru${US}n${DEL}`));
    expect(got.json.code).toBe(0);
  });
});

describe('threshold run, as a process: what it prints, what it keeps, and what its own processes are read for', () => {
  const home = folder();
  const file = join(home, 'nowhere.scn');
  const got = {} as Record<'shown' | 'kept', Reply>;
  let transcript = '';

  // ada names a door that is none, with U+001F in the word: the refusal names the word as it was sent.
  beforeAll(() => {
    writeFileSync(file, `seed 7\ngames hub trivia\nada! door no${US}where\n  ~ ^[^\\x1f]*where[^\\x1f]*$\n`);
    got.shown = call(home, ['run', '--show', file]);
    transcript = readFileSync(join(home, 'runs', 'nowhere.txt'), 'utf8');
    got.kept = call(home, ['run', '--keep', '--until', '4', file]);
  }, 240_000);

  afterAll(() => void call(home, ['down']));

  it('run --show: the step line, what was shown under it and the FAIL line hold the escape, and no control character; exit code 1', () => {
    const lines = got.shown.printed.split('\n');
    expect(lines[0]).toBe('ada! door no\\u001fwhere');
    expect(lines[1]).toMatch(/^ {2}\| No Game or Room "no\\u001fwhere" here/);
    expect(lines.find((line) => line.startsWith('FAIL'))).toMatch(/^FAIL nowhere\.scn:3\s+ada! door no\\u001fwhere\s+ada was shown a control character.*\\"no\\u001fwhere\\"/);
    expect(got.shown.printed).not.toMatch(CONTROL);
    expect(got.shown.code).toBe(1);
  });

  it('the transcript it keeps holds the escape, and no control character', () => {
    expect(transcript).toContain('  | No Game or Room "no\\u001fwhere" here');
    expect(transcript).not.toMatch(CONTROL);
  });

  it('run --keep, whose every call is a process: the file fails at the same step, and its own line reads what was sent; exit code 1', () => {
    const lines = got.kept.printed.split('\n');
    expect(lines[0]).toMatch(/^FAIL nowhere\.scn:3\s+ada! door no\\u001fwhere\s+ada was shown a control character.*\\"no\\u001fwhere\\"/);
    expect(readFileSync(join(home, 'runs', 'nowhere.txt'), 'utf8')).toContain('  FAIL ~ ^[^\\x1f]*where[^\\x1f]*$');
    expect(got.kept.printed).not.toMatch(CONTROL);
    expect(got.kept.code).toBe(1);
  });
});
