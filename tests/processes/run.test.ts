import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const threshold = join(root, 'bin/threshold');
const folder = () => mkdtempSync(join(tmpdir(), 'threshold-'));

interface Reply {
  code: number | null;
  lines: string[];
}

function call(home: string, args: string[]): Reply {
  const reply = spawnSync(threshold, args, { cwd: root, encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(reply.lines.join('\n'))?.[1] ?? '';

describe('threshold run, through real processes and a real socket', () => {
  const home = folder();
  const got = {} as Record<'all' | 'none' | 'empty' | 'wrong' | 'ws' | 'differs', Reply>;

  beforeAll(() => {
    got.all = call(home, ['run', 'tests/scenarios/']);
    got.none = call(home, ['run', 'tests/fixtures/scn/no-assert.scn']);
    got.empty = call(home, ['run', folder()]);
    got.wrong = call(home, ['run', 'tests/fixtures/scn/wrong.scn']);
    got.ws = call(home, ['run', '--ws', 'tests/scenarios/']);
    got.differs = call(home, ['run', 'tests/fixtures/scn/differs.scn']);
  }, 480_000);

  it('run tests/scenarios/: ok for each file with its steps and asserts, a summary with 0 failed · 0 skipped, exit code 0', () => {
    expect(got.all.lines).toEqual([
      expect.stringMatching(/^ok\s+poke\.scn\s+5 steps · 12 asserts · the same transcript through real processes$/),
      expect.stringMatching(/^ok\s+restart-forgets\.scn\s+4 steps · 4 asserts$/),
      expect.stringMatching(/^2 files · 2 passed · 0 failed · 0 skipped · 16 asserts · median \d+ lines per command$/),
    ]);
    expect(got.all.code).toBe(0);
  });

  it('run tests/fixtures/scn/no-assert.scn: exit code 1, and so a folder with no scenario file', () => {
    expect(got.none.lines[0]).toMatch(/^FAIL no-assert\.scn\s.*no assertion/);
    expect(got.none.code).toBe(1);
    expect(got.empty.lines[0]).toMatch(/^no scenario file: /);
    expect(got.empty.code).toBe(1);
  });

  it('run tests/fixtures/scn/wrong.scn: FAIL wrong.scn:5, what ada was shown, the path of the transcript and the --keep --until command', () => {
    expect(got.wrong.lines[0]).toMatch(/^FAIL wrong\.scn:5\s+\+ score 0 → 2\s+but ada was shown: "score 0 → 1"/);
    expect(got.wrong.lines[1]).toContain(`transcript ${join(home, 'runs', 'wrong.txt')} (`);
    expect(got.wrong.lines[1]).toMatch(/ · reproduce: threshold run --keep --until 5 tests\/fixtures\/scn\/wrong\.scn$/);
    expect(readFileSync(join(home, 'runs', 'wrong.txt'), 'utf8')).toContain('\nada> poke\n  | score 0 → 1\n');
    expect(got.wrong.code).toBe(1);
  });

  it('run --ws tests/scenarios/: the file marked ws gives the same transcript through real processes, and the other is skipped', () => {
    expect(got.ws.lines).toEqual([
      expect.stringMatching(/^ok\s+poke\.scn\s+5 steps · 12 asserts · the same transcript through real processes$/),
      expect.stringMatching(/^skip\s+restart-forgets\.scn\s/),
      expect.stringMatching(/^2 files · 1 passed · 0 failed · 1 skipped · 12 asserts · /),
    ]);
    expect(got.ws.code).toBe(0);
  });

  it('run tests/fixtures/scn/differs.scn, marked ws, on a Game that is not the same in a server process: every assertion holds both times, and it fails at the line whose transcript differs, exit code 1', () => {
    expect(got.differs.lines[0]).toMatch(/^FAIL differs\.scn:7\s+through real processes the transcript differs at its line 6: " {2}\| score 0 → 2" · in one process: " {2}\| score 0 → 1"$/);
    expect(got.differs.lines[1]).toContain(`transcripts ${join(home, 'runs', 'differs.ws.txt')} · ${join(home, 'runs', 'differs.txt')} · reproduce: threshold run --keep --until 7 tests/fixtures/scn/differs.scn`);
    expect(readFileSync(join(home, 'runs', 'differs.ws.txt'), 'utf8')).toContain('\n  ok   + score 0 →\n');
    expect(got.differs.lines.at(-1)).toMatch(/^1 file · 0 passed · 1 failed · 0 skipped/);
    expect(got.differs.code).toBe(1);
  });
});

describe('threshold record, then run --keep, through real processes and a real socket', () => {
  const home = folder();
  const file = join(home, 'x.scn');
  const got = {} as Record<'before' | 'recorded' | 'kept' | 'after' | 'again' | 'until' | 'stood' | 'on', Reply>;
  let code = '';

  beforeAll(() => {
    call(home, ['up', '--seed', '7', '--clock', 'manual', '--games', 'hub', '--fixtures', 'poke']);
    code = codeOf(call(home, ['do', '--as', 'ada', 'enter poke', 'poke']));
    call(home, ['do', '--as', 'bo', 'enter poke']);
    call(home, ['advance', '20s']);
    call(home, ['do', '--as', 'ada', 'pkoe']);
    got.before = call(home, ['inspect', 'room', code]);
    got.recorded = call(home, ['record', file]);
    got.kept = call(home, ['run', '--keep', file]);
    got.after = call(home, ['inspect', 'room', code]);
    got.again = call(home, ['record', join(home, 'y.scn')]);
    got.until = call(home, ['run', '--keep', '--until', '4', 'tests/fixtures/scn/wrong.scn']);
    got.stood = call(home, ['inspect', 'traveler', 'ada']);
    got.on = call(home, ['do', '--as', 'ada', 'poke']);
  }, 480_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('record x.scn: wrote 5 steps · 2 travelers · seed 7 · 0 assertions, and the file holds the session as a scenario file writes it', () => {
    expect(got.recorded).toEqual({ code: 0, lines: ['wrote 5 steps · 2 travelers · seed 7 · 0 assertions — add at least one; a file with none fails'] });
    expect(readFileSync(file, 'utf8').split('\n').slice(1)).toEqual(['seed 7', 'games hub poke', 'ada> enter poke', 'ada> poke', 'bo> enter poke', 'advance 20s', 'ada! pkoe', '']);
  });

  it('run --keep x.scn: inspect room <code> prints what it printed before the recording', () => {
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect(got.before.lines).toEqual([expect.stringMatching(new RegExp(`^${code} poke · r\\d+ · playing · 2 here · seed 7$`)), expect.stringMatching(/^\s+ada\s+playing · coins 1 · score 1$/), expect.stringMatching(/^\s+bo\s+playing · coins 1$/)]);
    expect(got.kept.lines[0]).toMatch(/^kept\s+x\.scn\s+5 steps · 0 asserts · the server is up at ws:\/\/\S+ for this home/);
    expect(got.kept.code).toBe(0);
    expect(got.after).toEqual(got.before);
  });

  it('the session it played is this home’s session now: record gives the same file again', () => {
    expect(got.again.code).toBe(0);
    expect(readFileSync(join(home, 'y.scn'), 'utf8').split('\n').slice(1)).toEqual(readFileSync(file, 'utf8').split('\n').slice(1));
  });

  it('run --keep --until 4 wrong.scn: the server is left up where line 4 ended, and a command by hand goes on from there', () => {
    expect(got.until.lines[0]).toMatch(/^kept\s+wrong\.scn\s+2 steps · 0 asserts · /);
    expect(got.until.code).toBe(0);
    expect(got.stood.lines.join('\n')).toMatch(/ poke {2}coins 1 · score 1$/);
    expect(got.on.lines[0]).toBe('score 1 → 2');
    expect(got.on.code).toBe(0);
  });
});
