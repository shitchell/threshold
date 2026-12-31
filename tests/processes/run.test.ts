import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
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
  const got = {} as Record<'all' | 'none' | 'empty' | 'wrong' | 'ws' | 'differs' | 'shown' | 'onePoint', Reply>;
  /** A file on the Game two-faced that holds in one process, where a poke is one point, and not in a server process. */
  const onePoint = join(home, 'one-point.scn');

  beforeAll(() => {
    got.all = call(home, ['run', 'tests/scenarios/']);
    got.none = call(home, ['run', 'tests/fixtures/scn/no-assert.scn']);
    got.empty = call(home, ['run', folder()]);
    got.wrong = call(home, ['run', 'tests/fixtures/scn/wrong.scn']);
    got.ws = call(home, ['run', '--ws', 'tests/scenarios/poke.scn', 'tests/scenarios/restart-forgets.scn']);
    got.differs = call(home, ['run', 'tests/fixtures/scn/differs.scn']);
    got.shown = call(home, ['run', '--show', 'tests/scenarios/sealed-score.scn']);
    writeFileSync(onePoint, ['seed 7', 'games hub tests/fixtures/scn/two-faced', 'ws', 'ada> enter two-faced', 'ada> poke', '  + score 0 → 1', ''].join('\n'));
    got.onePoint = call(home, ['run', '--show', onePoint]);
  }, 480_000);

  it('run tests/scenarios/: ok for each file with its steps and asserts, a summary with 0 failed · 0 skipped, exit code 0', () => {
    const files = got.all.lines.slice(0, -1);
    const through = ' · the same transcript through real processes';
    expect(files.filter((line) => !/^ok\s+\S+\.scn\s+[1-9]\d* steps · [1-9]\d* asserts( · the same transcript through real processes)?$/.test(line))).toEqual([]);
    expect(files.filter((line) => line.endsWith(through)).length).toBeGreaterThan(0);
    expect(got.all.lines.at(-1)).toMatch(new RegExp(`^${files.length} files? · ${files.length} passed · 0 failed · 0 skipped · [1-9]\\d* asserts · median \\d+ lines per command$`));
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

  it('run --ws poke.scn restart-forgets.scn: the file marked ws gives the same transcript through real processes, and the other is skipped', () => {
    expect(got.ws.lines).toEqual([
      expect.stringMatching(/^ok\s+poke\.scn\s+[1-9]\d* steps · [1-9]\d* asserts · the same transcript through real processes$/),
      expect.stringMatching(/^skip\s+restart-forgets\.scn\s/),
      expect.stringMatching(/^2 files · 1 passed · 0 failed · 1 skipped · [1-9]\d* asserts · /),
    ]);
    expect(got.ws.code).toBe(0);
  });

  it('run tests/fixtures/scn/differs.scn, marked ws, on a Game that is not the same in a server process: every assertion holds both times, and it fails at the line whose transcript differs, exit code 1', () => {
    expect(got.differs.lines[0]).toMatch(/^FAIL differs\.scn:7\s+through real processes the transcript differs at its line 7: " {2}\| score 0 → 2" · in one process: " {2}\| score 0 → 1"$/);
    expect(got.differs.lines[1]).toContain(`transcripts ${join(home, 'runs', 'differs.ws.txt')} · ${join(home, 'runs', 'differs.txt')} · reproduce: threshold run --keep --until 7 tests/fixtures/scn/differs.scn`);
    expect(readFileSync(join(home, 'runs', 'differs.ws.txt'), 'utf8')).toContain('\n  ok   + score 0 →\n');
    expect(got.differs.lines.at(-1)).toMatch(/^1 file · 0 passed · 1 failed · 0 skipped/);
    expect(got.differs.code).toBe(1);
  });

  it('run --show tests/scenarios/sealed-score.scn: each step line of the file, under each what its sender was shown, then its ok line, exit code 0', () => {
    const steps = readFileSync(join(root, 'tests/scenarios/sealed-score.scn'), 'utf8').split('\n').filter((line) => /^[\w:-]+[>!] /.test(line)).map((line) => line.replace(/\s+#.*$/, ''));
    const { lines } = got.shown;
    expect(steps.length).toBeGreaterThan(1);
    expect(lines.filter((line) => !line.startsWith(' '))).toEqual([...steps, expect.stringMatching(new RegExp(`^ok\\s+sealed-score\\.scn\\s+${steps.length} steps · [1-9]\\d* asserts · the same transcript through real processes$`)), expect.stringMatching(/^1 file · 1 passed · 0 failed · 0 skipped/)]);
    expect(lines.filter((_line, at) => steps.includes(lines[at - 1] ?? '')).filter((line) => !line.startsWith('  | '))).toEqual([]);
    const under = lines.slice(lines.indexOf('ada> guess B') + 1, lines.indexOf('bo> look'));
    expect(under.filter((line) => /^ {2}\| score 0 → [1-9]/.test(line))).toHaveLength(1);
    expect(under).toContain('  ok   bo - score');
    expect(got.shown.code).toBe(0);
  });

  it('run --show of a file marked ws that holds in one process and not through real processes: what is shown is the play that failed, exit code 1', () => {
    const { lines } = got.onePoint;
    const at = lines.findIndex((line) => /^FAIL one-point\.scn:6\s+through real processes: \+ score 0 → 1\s+but ada was shown: "score 0 → 2"/.test(line));
    expect(lines.slice(0, at)).toEqual(readFileSync(join(home, 'runs', 'one-point.ws.txt'), 'utf8').trimEnd().split('\n'));
    expect(lines.slice(lines.indexOf('ada> poke')).slice(0, 2)).toEqual(['ada> poke', '  | score 0 → 2']);
    expect(lines[at - 1]).toBe('  FAIL + score 0 → 1');
    expect(got.onePoint.code).toBe(1);
  });
});

describe('threshold record, then run --keep, through real processes and a real socket', () => {
  const home = folder();
  const file = join(home, 'x.scn');
  const got = {} as Record<'before' | 'hubBefore' | 'recorded' | 'kept' | 'after' | 'hubAfter' | 'again' | 'until' | 'stood' | 'on' | 'reads' | 'hubLeft', Reply>;
  let code = '';
  let hub = '';

  beforeAll(() => {
    call(home, ['up', '--seed', '7', '--clock', 'manual', '--games', 'hub', '--fixtures', 'poke']);
    hub = codeOf(call(home, ['look', '--as', 'cy']));
    code = codeOf(call(home, ['do', '--as', 'ada', 'enter poke', 'poke']));
    call(home, ['do', '--as', 'bo', 'enter poke']);
    call(home, ['advance', '20s']);
    call(home, ['do', '--as', 'ada', 'pkoe']);
    call(home, ['do', '--as', 'ada', 'poke #2']);
    got.before = call(home, ['inspect', 'room', code]);
    got.hubBefore = call(home, ['inspect', 'room', hub]);
    got.recorded = call(home, ['record', file]);
    got.kept = call(home, ['run', '--keep', file]);
    got.after = call(home, ['inspect', 'room', code]);
    got.hubAfter = call(home, ['inspect', 'room', hub]);
    got.again = call(home, ['record', join(home, 'y.scn')]);
    got.until = call(home, ['run', '--keep', '--until', '4', 'tests/fixtures/scn/wrong.scn']);
    got.stood = call(home, ['inspect', 'traveler', 'ada']);
    got.on = call(home, ['do', '--as', 'ada', 'poke']);
    got.reads = call(home, ['run', '--keep', 'tests/fixtures/scn/M1-17.an-assertion-reads.scn']);
    got.hubLeft = call(home, ['inspect', 'room', codeOf(call(home, ['look', '--as', 'bo']))]);
  }, 480_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('record x.scn: wrote 7 steps · 3 travelers · seed 7 · 0 assertions, and the file holds the session as a scenario file writes it', () => {
    expect(got.recorded).toEqual({ code: 0, lines: ['wrote 7 steps · 3 travelers · seed 7 · 0 assertions — add at least one; a file with none fails'] });
    expect(readFileSync(file, 'utf8').split('\n').slice(1)).toEqual(['seed 7', 'games hub poke', 'cy> look', 'ada> enter poke', 'ada> poke', 'bo> enter poke', 'advance 20s', 'ada! pkoe', 'ada! poke \\#2', '']);
  });

  it('run --keep x.scn: inspect room <code> prints what it printed before the recording', () => {
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect(got.before.lines).toEqual([expect.stringMatching(new RegExp(`^${code} poke · r\\d+ · playing · 2 here · seed 7$`)), expect.stringMatching(/^\s+ada\s+playing · coins 1 · score 1$/), expect.stringMatching(/^\s+bo\s+playing · coins 1$/)]);
    expect(got.hubBefore.lines).toEqual([expect.stringMatching(new RegExp(`^${hub} hub · r\\d+ · playing · 1 here · seed 7$`)), expect.stringMatching(/^\s+cy\s+playing$/)]);
    expect(got.kept.lines[0]).toMatch(/^kept\s+x\.scn\s+7 steps · 0 asserts · the server is up at ws:\/\/\S+ for this home/);
    expect(got.kept.code).toBe(0);
    expect(got.after).toEqual(got.before);
    expect(got.hubAfter).toEqual(got.hubBefore);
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

  it('run --keep M1-17.an-assertion-reads.scn: zed - anything fails at line 8, and the hub of the server that is left up holds bo and no zed', () => {
    expect(got.reads.lines[0]).toMatch(/^FAIL M1-17\.an-assertion-reads\.scn:8\s+zed - anything\s+but the server holds no traveler zed: /);
    expect(got.reads.code).toBe(1);
    expect(got.hubLeft.lines).toEqual([expect.stringMatching(/^[A-Z]{4} hub · r\d+ · playing · 1 here · seed 7$/), expect.stringMatching(/^\s+bo\s+playing$/)]);
  });
});

describe('threshold run --keep, one file after another in one home, through real processes and a real socket', () => {
  const home = folder();
  /** A file in which bo's surface asks for nothing: played by itself it is ok, bo being shown metres. */
  const file = join(home, 'asks-for-none.scn');
  const got = {} as Record<'asked' | 'none' | 'stood' | 'shown', Reply>;

  beforeAll(() => {
    writeFileSync(file, ['seed 7', 'games hub vault', 'ada> enter vault', 'bo> enter {ada.room}', 'bo> measure', '  + height 1.8 m', '  - ft', ''].join('\n'));
    got.asked = call(home, ['run', '--keep', 'tests/scenarios/metrics-height.scn']);
    got.none = call(home, ['run', '--keep', file]);
    got.stood = call(home, ['look', '--as', 'bo']);
    got.shown = call(home, ['run', '--keep', '--until', '4', '--show', 'tests/fixtures/scn/wrong.scn']);
  }, 240_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('a name the file gives no units is shown metres, whatever a file kept before it in this home asked for that name: after metrics-height.scn, where bo asks for imperial units, asks-for-none.scn is kept with bo shown 1.8 m, and a look by hand goes on in metres', () => {
    expect(got.asked.lines[0]).toMatch(/^kept\s+metrics-height\.scn\s+4 steps · 6 asserts · /);
    expect(got.none.lines[0]).toMatch(/^kept\s+asks-for-none\.scn\s+3 steps · 2 asserts · /);
    expect(got.none.code).toBe(0);
    expect(got.stood.lines).toContain('height 1.8 m');
  });

  it('run --keep --until 4 --show wrong.scn: the step lines as far as line 4, under each what its sender was shown, above the kept line, exit code 0', () => {
    const { lines } = got.shown;
    expect(lines.filter((line) => !line.startsWith(' '))).toEqual(['ada> enter poke', 'ada> poke', expect.stringMatching(/^kept\s+wrong\.scn\s+2 steps · 0 asserts · the server is up at /), expect.stringMatching(/^1 file · 1 passed · 0 failed/)]);
    expect(lines.slice(lines.indexOf('ada> poke')).slice(0, 2)).toEqual(['ada> poke', '  | score 0 → 1']);
    expect(got.shown.code).toBe(0);
  });
});
