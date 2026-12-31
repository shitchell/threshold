import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { call, committedTree, emptyFolder, removeFolders, steeredTree, type Printed } from './scratch';

const seconds = / · \d+\.\d s$/;
const load = / · load \d+\.\d$/;

/** What `make` gives, made once, when a test first reads it. */
function once<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;
  return () => (made ??= make());
}

/** The lines of a file, without the empty one after its last. */
const linesOf = (path: string): string[] => readFileSync(path, 'utf8').trimEnd().split('\n');

/** The report a call named on the first line it printed: its path, the pid beside it, and the lines of the file. */
function reportOf(reply: Printed): { path: string; pid: string; lines: string[] } {
  const [, path = '', pid = ''] = /^report: (\S+) · pid (\d+) · load \d+\.\d$/.exec(reply.out[0] ?? '') ?? [];
  return { path, pid, lines: path === '' ? [] : linesOf(path) };
}

/** The fixture tree and one home: the gate over a chunk twice at once, and over a phase, all three in that home. */
const filed = once(async () => {
  const root = committedTree({ 'package.json': '{ "private": true, "type": "module" }\n' });
  const home = emptyFolder();
  const gate = (...args: string[]): Promise<Printed> => call('gate', args, { root, env: { THRESHOLD_HOME: home } });
  const [chunk, twin, phase] = await Promise.all([gate('chunk', 'held'), gate('chunk', 'held'), gate('phase', 'M9-P0')]);
  return { home, chunk, twin, phase };
});

/**
 * A run that the test holds: the gate over a chunk of the steered tree, whose C3 ends when the test says so. What the
 * report held when C1 had ended and C3 had not, what `gate wait` gave then, and what it gave once the run was over.
 */
const held = once(async () => {
  const [root, home, release] = [steeredTree(), emptyFolder(), join(emptyFolder(), 'release')];
  const wait = (...args: string[]): Promise<Printed> => call('gate', ['wait', ...args], { root, env: { THRESHOLD_HOME: home, GATE_WAIT: '1' } });
  const run = call('gate', ['chunk', 'held'], { root, env: { THRESHOLD_HOME: home, SUBJECT: 'held', RELEASE: release } });
  const before = async (): Promise<{ during: string[]; waiting: Printed }> => ({
    during: await vi.waitFor(
      () => {
        const lines = linesOf(join(home, 'gate', readdirSync(join(home, 'gate'))[0] ?? ''));
        expect(lines.join('\n')).toContain('ended: C1 types  pass');
        return lines;
      },
      { timeout: 100_000, interval: 200 },
    ),
    waiting: await wait(),
  });
  const seen = await before().finally(() => writeFileSync(release, ''));
  const reply = await run;
  return { reply, ...seen, after: await wait(), named: await wait(reportOf(reply).path) };
});

const packaged = { 'package.json': '{ "private": true, "type": "module" }\n' };

/** A test file whose one test ends when the file `RELEASE` names is there, and one whose first test is red. */
const releasedSpec = `import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';

it('ends when it is released', async () => {
  while (!existsSync(process.env.RELEASE ?? '')) await new Promise((resume) => setTimeout(resume, 100));
  expect(existsSync(process.env.RELEASE ?? '')).toBe(true);
}, 120_000);
`;
const fiveSpec = "import { expect, it } from 'vitest';\n\nit('is five', () => {\n  expect(4).toBe(5);\n});\n";

/**
 * One call that the test holds, in a home of its own, until `gate wait` has been asked for its report: the report's
 * path, read from the home once the report says that something started, what `gate wait` gave then, the call's reply,
 * and what `gate wait` gave for that path once the call was over.
 */
async function heldCall(root: string, args: string[], env: Record<string, string> = {}) {
  const [home, release] = [emptyFolder(), join(emptyFolder(), 'release')];
  const wait = (path: string): Promise<Printed> => call('gate', ['wait', path], { root, env: { THRESHOLD_HOME: home, GATE_WAIT: '1' } });
  const run = call('gate', args, { root, env: { THRESHOLD_HOME: home, RELEASE: release, ...env } });
  const before = async (): Promise<{ path: string; waiting: Printed }> => {
    const path = await vi.waitFor(
      () => {
        const found = join(home, 'gate', (existsSync(join(home, 'gate')) ? readdirSync(join(home, 'gate')) : [])[0] ?? 'no report yet');
        expect(readFileSync(found, 'utf8')).toContain('\nstarted: ');
        return found;
      },
      { timeout: 60_000, interval: 200 },
    );
    return { path, waiting: await wait(path) };
  };
  const seen = await before().finally(() => writeFileSync(release, ''));
  const reply = await run;
  return { home, reply, ...seen, after: await wait(seen.path) };
}

/** `gate member C3` over the steered tree, and `gate test` over a file of a tree of its own, each held until the test lets it end. */
const heldAlone = once(async () => {
  const tree = committedTree({ ...packaged, 'src/released.spec.ts': releasedSpec });
  const [member, test] = await Promise.all([heldCall(steeredTree(), ['member', 'C3'], { SUBJECT: 'held' }), heldCall(tree, ['test', 'src/released.spec.ts'])]);
  return { member, test };
});

/**
 * `gate member` and `gate test`, each to its end in a home of its own: a member that passes, one that fails, one that
 * is switched off and one asked for with a chunk id; test files that hold, and two of which one is red.
 */
const alone = once(async () => {
  const [steered, tree] = [steeredTree(), committedTree({ ...packaged, 'src/five.spec.ts': fiveSpec })];
  const gate = async (root: string, args: string[], env: Record<string, string> = {}): Promise<{ home: string; reply: Printed }> => {
    const home = emptyFolder();
    return { home, reply: await call('gate', args, { root, env: { THRESHOLD_HOME: home, ...env } }) };
  };
  const [passed, failed, off, listed, green, red, noMember, noFile] = await Promise.all([
    gate(steered, ['member', 'C3']),
    gate(steered, ['member', 'C3'], { SUBJECT: 'fails' }),
    gate(steered, ['member', 'C4']),
    gate(tree, ['member', 'C5', 'held']),
    gate(tree, ['test', 'src/double.spec.ts']),
    gate(tree, ['test', 'src/five.spec.ts', 'src/double.spec.ts']),
    gate(steered, ['member', 'C9']),
    gate(tree, ['test']),
  ]);
  return { passed, failed, off, listed, green, red, noMember, noFile };
});

/** A home, with the reports a test writes in it by name: each line of `lines` is one line of the file. */
function written(reports: Record<string, string[]>): { home: string; path: (name: string) => string } {
  const home = emptyFolder();
  mkdirSync(join(home, 'gate'));
  const path = (name: string): string => join(home, 'gate', name);
  for (const [name, lines] of Object.entries(reports)) writeFileSync(path(name), `${lines.join('\n')}\n`);
  return { home, path };
}

/** `gate wait` in a home, given at most `most` seconds to wait. */
const waitIn = (home: string, most: number, ...args: string[]): Promise<Printed> =>
  call('gate', ['wait', ...args], { root: emptyFolder(), env: { THRESHOLD_HOME: home, GATE_WAIT: String(most) } });

/** The first line of a report that names a pid. */
const first = (pid: number): string => `report: /a/home/gate/chunk-x.${pid}.txt · pid ${pid} · load 1.0`;
const twelve = [first(1), ...['C1', 'C2', 'C3'].map((id) => `ended: ${id} a line`), ...['C1', 'C2', 'C3', 'C4', 'C5'].map((id) => `${id} a line`), '   → a failure   rerun: a command', 'gate chunk x: FAIL · 1 of 5 failed · 0 skipped · load 1.2'];

afterAll(removeFolders);

describe('the report of gate chunk and gate phase', () => {
  it('is named on the first line they print, a file of the call\'s own in the folder gate of the home, with the pid and the load', async () => {
    const ran = await filed();
    for (const [reply, name] of [[ran.chunk, 'chunk-held'], [ran.twin, 'chunk-held'], [ran.phase, 'phase-M9-P0']] as const) {
      const { path, pid } = reportOf(reply);
      expect(path).toBe(join(ran.home, 'gate', `${name}.${pid}.txt`));
      expect(Number(pid)).toBeGreaterThan(1);
    }
  }, 120_000);

  it('holds the lines the call printed, in their order, and after them exit and the code the call exited with', async () => {
    const ran = await filed();
    for (const reply of [ran.chunk, ran.twin, ran.phase]) {
      expect(reportOf(reply).lines.filter((line) => !/^(ended|started): /.test(line))).toEqual([...reply.out, `exit ${reply.code}`]);
      expect(reply.code).toBe(3);
    }
  }, 120_000);

  it('holds the line of each member as the call wrote it when that member ended', async () => {
    const ran = await filed();
    for (const reply of [ran.chunk, ran.twin, ran.phase]) {
      const ended = reply.lines.filter((line) => line.startsWith('ended: '));
      expect(ended.length).toBeGreaterThanOrEqual(3);
      expect(reportOf(reply).lines.filter((line) => line.startsWith('ended: '))).toEqual(ended);
    }
  }, 120_000);

  it('ends with the aggregate line, which ends with the load, and exit: what tail -n 2 of the file shows', async () => {
    const ran = await filed();
    const tail = reportOf(ran.chunk).lines.slice(-2);
    expect(tail[0]).toMatch(load);
    expect(tail[0]?.replace(load, '')).toBe('gate chunk held: skipped · 0 of 5 failed · 2 skipped');
    expect(tail[1]).toBe('exit 3');
    expect(reportOf(ran.phase).lines.at(-2)).toMatch(/^gate phase M9-P0: skipped · 0 of 3 failed · 1 skipped · load \d+\.\d$/);
  }, 120_000);

  it('is one file for each of two calls at once in one home: each names its own pid, and holds one first line and one exit', async () => {
    const ran = await filed();
    const [one, other] = [reportOf(ran.chunk), reportOf(ran.twin)];
    expect(one.path).not.toBe(other.path);
    expect(one.pid).not.toBe(other.pid);
    for (const { lines, pid } of [one, other]) {
      expect(lines.filter((line) => line.startsWith('report: '))).toEqual([expect.stringContaining(` · pid ${pid} · `)]);
      expect(lines.filter((line) => line.startsWith('exit '))).toEqual(['exit 3']);
      expect(lines.filter((line) => line.startsWith('gate chunk held: '))).toHaveLength(1);
    }
  }, 120_000);

  it('holds the line of a member that has ended while another still runs, and no aggregate and no exit yet', async () => {
    const { during } = await held();
    expect(during[0]).toMatch(/^report: /);
    expect(during.filter((line) => line.startsWith('ended: C3 ') || line.startsWith('gate chunk ') || line.startsWith('exit '))).toEqual([]);
  }, 120_000);

  it('holds a line for each member that runs, written when it starts and never printed: that of C5 after C2 has ended, and none for P1, which is other members', async () => {
    const ran = await filed();
    const started = (lines: string[]): string[] => lines.filter((line) => line.startsWith('started: ')).map((line) => line.slice('started: '.length));
    for (const reply of [ran.chunk, ran.twin]) {
      const { lines } = reportOf(reply);
      expect(started(lines).sort()).toEqual(['C1', 'C2', 'C5']);
      expect(lines.indexOf('started: C5')).toBeGreaterThan(lines.findIndex((line) => line.startsWith('ended: C2 ')));
    }
    expect(started(reportOf(ran.phase).lines).sort()).toEqual(['C1', 'C2', 'P2']);
    for (const reply of [ran.chunk, ran.twin, ran.phase]) expect(started(reply.lines)).toEqual([]);
  }, 120_000);
});

describe('the report of gate member and gate test', () => {
  it('is named on the first line each prints, a file of the call\'s own in the folder gate of the home, with the pid and the load: member-<member id>, then the chunk id where one was given, or test', async () => {
    const ran = await alone();
    for (const [{ home, reply }, name] of [[ran.passed, 'member-C3'], [ran.failed, 'member-C3'], [ran.off, 'member-C4'], [ran.listed, 'member-C5-held'], [ran.green, 'test'], [ran.red, 'test']] as const) {
      const { path, pid } = reportOf(reply);
      expect(path).toBe(join(home, 'gate', `${name}.${pid}.txt`));
      expect(Number(pid)).toBeGreaterThan(1);
      expect(readdirSync(join(home, 'gate'))).toEqual([`${name}.${pid}.txt`]);
    }
  }, 120_000);

  it('holds what the call printed, in its order, and after it exit and the code the call exited with: 0, 1 and 3 for a member, 0 and 1 for gate test', async () => {
    const ran = await alone();
    for (const [{ reply }, code] of [[ran.passed, 0], [ran.failed, 1], [ran.off, 3], [ran.listed, 0], [ran.green, 0], [ran.red, 1]] as const) {
      expect(reportOf(reply).lines.filter((line) => !line.startsWith('started: '))).toEqual([...reply.out, `exit ${code}`]);
      expect(reply.lines).toEqual(reply.out);
      expect(reply.code).toBe(code);
    }
  }, 120_000);

  it('stands above what each printed before: under it a member\'s line and its failures, or the red tests of gate test and its count', async () => {
    const ran = await alone();
    const under = ({ reply }: { reply: Printed }): string[] => reply.out.slice(1).map((line) => line.replace(seconds, ''));
    expect(under(ran.passed)).toEqual(['C3 scenarios  pass  1 files · 0 failed · 0 skipped']);
    expect(under(ran.failed)).toEqual(['C3 scenarios  FAIL  1 files · 1 failed · 0 skipped', expect.stringMatching(/^ {3}→ FAIL one\.scn:2 a line that nobody printed {3}rerun: /)]);
    expect(under(ran.off)).toEqual(['C4 load  skipped-no-subject  switched off in tools/gate.subjects.json']);
    expect(under(ran.listed)).toEqual(['C5 proof  pass  2 of 2 lines of held.list have a passing test · 1 test files run']);
    expect(under(ran.green)).toEqual(['0 red of 3 run']);
    expect(under(ran.red)).toEqual(['red: src/five.spec.ts > is five · expected 4 to be 5', '1 red of 4 run']);
  }, 120_000);

  it('holds a line for what runs, written when it starts and never printed: the member, or each file gate test was given — and none for a member that is switched off', async () => {
    const ran = await alone();
    const started = ({ reply }: { reply: Printed }): string[] => reportOf(reply).lines.filter((line) => line.startsWith('started: '));
    expect([started(ran.passed), started(ran.failed), started(ran.off), started(ran.listed)]).toEqual([['started: C3'], ['started: C3'], [], ['started: C5']]);
    expect([started(ran.green), started(ran.red)]).toEqual([['started: src/double.spec.ts'], ['started: src/five.spec.ts', 'started: src/double.spec.ts']]);
  }, 120_000);

  it('is not written by a call that is refused: the usage line alone, exit 2, and nothing in the home', async () => {
    const ran = await alone();
    for (const { home, reply } of [ran.noMember, ran.noFile]) {
      expect(reply.lines).toEqual([expect.stringMatching(/^usage: gate chunk /)]);
      expect(reply.code).toBe(2);
      expect(readdirSync(home)).toEqual([]);
    }
  }, 120_000);
});

describe('gate wait', () => {
  describe('over a run of the gate', () => {
    it('prints one line while the run goes on — still running, its seconds, the members that have ended and those that still run — and exits 4', async () => {
      const { waiting } = await held();
      expect(waiting.lines).toHaveLength(1);
      const [, ended = '', running = ''] = /^still running · \d+ s · ended (C[125](?: C[125])*) · running (C[235](?: C[235])*)$/.exec(waiting.lines[0] ?? '') ?? [];
      expect(ended.split(' ')).toContain('C1');
      expect(running.split(' ')).toContain('C3');
      expect(running.split(' ').filter((id) => ended.split(' ').includes(id))).toEqual([]);
      expect(waiting.code).toBe(4);
    }, 120_000);

    it('prints the last eight lines of the newest report of the home once the run has ended, and exits as the gate did', async () => {
      const { reply, after } = await held();
      expect(after.lines).toEqual(reportOf(reply).lines.slice(-8));
      expect(after.lines.slice(-7).map((line) => line.replace(seconds, '').replace(load, ''))).toEqual([
        'C1 types  pass  2 files · 0 errors',
        'C2 unit  pass  3 run (baseline 1) · 0 failed · 0 skipped',
        'C3 scenarios  pass  1 files · 0 failed · 0 skipped',
        'C4 load  skipped-no-subject  switched off in tools/gate.subjects.json',
        'C5 proof  pass  2 of 2 lines of held.list have a passing test',
        'gate chunk held: skipped · 0 of 5 failed · 1 skipped',
        'exit 3',
      ]);
      expect([reply.code, after.code]).toEqual([3, 3]);
    }, 120_000);

    it('gives the same for that report when it is named', async () => {
      const { after, named } = await held();
      expect(named).toEqual(after);
    }, 120_000);
  });

  describe('over a run of gate member or of gate test', () => {
    it('prints one line while the run goes on — still running, its seconds, and what runs: the member, or the files gate test was given — and exits 4', async () => {
      const { member, test } = await heldAlone();
      expect(member.waiting.lines).toEqual([expect.stringMatching(/^still running · \d+ s · running C3$/)]);
      expect(test.waiting.lines).toEqual([expect.stringMatching(/^still running · \d+ s · running src\/released\.spec\.ts$/)]);
      expect([member.waiting.code, test.waiting.code]).toEqual([4, 4]);
    }, 120_000);

    it('prints the lines of the report once the run has ended — the member\'s line, or the count of gate test, and exit — and exits as the call did', async () => {
      const { member, test } = await heldAlone();
      for (const { reply, after } of [member, test]) expect(after.lines).toEqual(reportOf(reply).lines.slice(-8));
      expect(member.after.lines.slice(-2).map((line) => line.replace(seconds, ''))).toEqual(['C3 scenarios  pass  1 files · 0 failed · 0 skipped', 'exit 0']);
      expect(test.after.lines.slice(-2).map((line) => line.replace(seconds, ''))).toEqual(['0 red of 1 run', 'exit 0']);
      expect([member.reply.code, member.after.code, test.reply.code, test.after.code]).toEqual([0, 0, 0, 0]);
    }, 120_000);

    it('exits 1 for a gate test that was red, with its red line above the count', async () => {
      const { red } = await alone();
      const reply = await waitIn(red.home, 150);
      expect(reply.lines.slice(-3).map((line) => line.replace(seconds, ''))).toEqual(['red: src/five.spec.ts > is five · expected 4 to be 5', '1 red of 4 run', 'exit 1']);
      expect(reply.code).toBe(1);
    }, 120_000);
  });

  describe('over a report that has its exit line', () => {
    it.each([0, 1, 3])('prints its last eight lines and exits %i, the code the line holds', async (code) => {
      const { home, path } = written({ 'chunk-x.1.txt': [...twelve, `exit ${code}`] });
      const reply = await waitIn(home, 150, path('chunk-x.1.txt'));
      expect(reply.lines).toEqual([...twelve.slice(-7), `exit ${code}`]);
      expect(reply.code).toBe(code);
    }, 60_000);

    it('takes the newest report of the home when none is named', async () => {
      const { home } = written({ 'chunk-x.1.txt': [first(1), 'the older run', 'exit 0'] });
      await new Promise((resume) => setTimeout(resume, 20));
      writeFileSync(join(home, 'gate', 'chunk-a.2.txt'), `${first(2)}\nthe newer run\nexit 1\n`);
      const reply = await waitIn(home, 150);
      expect(reply.lines).toEqual([first(2), 'the newer run', 'exit 1']);
      expect(reply.code).toBe(1);
    }, 60_000);
  });

  describe('over a report with no exit line, whose pid is alive', () => {
    it('waits for as long as it is given, then prints still running with the members that have ended, in the order they ended, and those that started and have not, and exits 4', async () => {
      const started = ['C1', 'C2', 'C3', 'C4'].map((id) => `started: ${id}`);
      const { home, path } = written({ 'chunk-x.1.txt': [first(process.pid), ...started, 'ended: C4 load  pass  a line · 1.0 s', 'ended: C1 types  pass  2 files · 0 errors · 2.0 s'] });
      const began = Date.now();
      const reply = await waitIn(home, 1, path('chunk-x.1.txt'));
      expect(Date.now() - began).toBeGreaterThanOrEqual(1000);
      expect(reply.lines).toEqual([expect.stringMatching(/^still running · \d+ s · ended C4 C1 · running C2 C3$/)]);
      expect(reply.code).toBe(4);
    }, 60_000);

    it.each([
      ['what still runs alone, where nothing has ended', ['started: C2'], 'running C2'],
      ['what has ended alone, where nothing else has started', ['started: C1', 'started: C2', 'ended: C2 unit  pass  a line · 1.0 s', 'ended: C1 types  pass  a line · 2.0 s'], 'ended C2 C1'],
      ['a member that is other members among those that have ended, though it never started', ['started: C1', 'started: P3', 'ended: C1 types  pass  a line · 1.0 s', 'ended: P1 whole tree  pass  a line · 1.0 s'], 'ended C1 P1 · running P3'],
      ['the files of a gate test, each whole', ['started: src/one.spec.ts', 'started: tests/processes'], 'running src/one.spec.ts tests/processes'],
      ['that nothing has started, where the report holds no such line', [], 'nothing has started'],
    ])('names %s', async (_, lines, named) => {
      const { home } = written({ 'chunk-x.1.txt': [first(process.pid), ...lines] });
      const reply = await waitIn(home, 0.3);
      expect(reply.lines.map((line) => line.replace(/ · \d+ s · /, ' · '))).toEqual([`still running · ${named}`]);
      expect(reply.code).toBe(4);
    }, 60_000);

    it('ends when the exit line is written, with the report\'s last lines and that code, and does not wait on', async () => {
      const { home, path } = written({ 'chunk-x.1.txt': [first(process.pid)] });
      const waiting = waitIn(home, 150);
      setTimeout(() => appendFileSync(path('chunk-x.1.txt'), 'gate chunk x: pass · 0 of 5 failed · 0 skipped · load 1.0\nexit 0\n'), 3000);
      const reply = await waiting;
      expect(reply.lines).toEqual([first(process.pid), 'gate chunk x: pass · 0 of 5 failed · 0 skipped · load 1.0', 'exit 0']);
      expect(reply.code).toBe(0);
    }, 60_000);

    it('waits no longer than 150 s, whatever it is given', async () => {
      const { home } = written({ 'chunk-x.1.txt': [first(process.pid)] });
      const reply = await waitIn(home, 0.5);
      const over = await call('gate', ['wait'], { root: emptyFolder(), env: { THRESHOLD_HOME: home, GATE_WAIT: '151' } });
      expect(reply.code).toBe(4);
      expect([over.code, over.lines.length]).toEqual([2, 1]);
      expect(over.lines[0]).toMatch(/^usage: gate chunk .*gate wait \[<report>\].*GATE_WAIT=/);
    }, 60_000);
  });

  describe('over a report with no exit line, whose pid is gone', () => {
    it('prints ended with no verdict at once, and exits 1', async () => {
      const gone = spawnSync('true').pid;
      const { home } = written({ 'chunk-x.1.txt': [first(gone), 'ended: C1 types  pass  2 files · 0 errors · 1.0 s'] });
      const started = Date.now();
      const reply = await waitIn(home, 150);
      expect(reply.lines).toEqual(['ended with no verdict']);
      expect(reply.code).toBe(1);
      expect(Date.now() - started).toBeLessThan(60_000);
    }, 100_000);
  });

  describe('asked for what is not there', () => {
    it('prints one line that says where it found no report, and exits 2, in a home that holds none', async () => {
      const home = emptyFolder();
      const reply = await waitIn(home, 150);
      expect(reply.lines).toEqual([`usage: gate wait [<report>] · no report in ${join(home, 'gate')}`]);
      expect(reply.code).toBe(2);
    }, 60_000);

    it('prints one line that names the file, and exits 2, given a path where no report is', async () => {
      const { home, path } = written({});
      const reply = await waitIn(home, 150, path('chunk-x.9.txt'));
      expect(reply.lines).toEqual([`usage: gate wait [<report>] · no report at ${path('chunk-x.9.txt')}`]);
      expect(reply.code).toBe(2);
    }, 60_000);

    it('prints the usage line, which names gate wait and its exit 4, and exits 2, given two paths', async () => {
      const { home, path } = written({ 'chunk-x.1.txt': [...twelve, 'exit 0'] });
      const reply = await waitIn(home, 150, path('chunk-x.1.txt'), path('chunk-x.1.txt'));
      expect(reply.lines).toEqual([expect.stringMatching(/^usage: gate chunk .* · gate wait \[<report>\] \(exit 4: still running\) · /)]);
      expect(reply.code).toBe(2);
    }, 60_000);
  });
});
