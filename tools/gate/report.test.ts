import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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
      expect(reportOf(reply).lines.filter((line) => !line.startsWith('ended: '))).toEqual([...reply.out, `exit ${reply.code}`]);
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

  it('is not written by gate member, which prints its one line as before', async () => {
    const home = emptyFolder();
    const reply = await call('gate', ['member', 'C3'], { root: steeredTree(), env: { THRESHOLD_HOME: home } });
    expect(reply.lines.map((line) => line.replace(seconds, ''))).toEqual(['C3 scenarios  pass  1 files · 0 failed · 0 skipped']);
    expect(readdirSync(home)).toEqual([]);
  }, 60_000);
});

describe('gate wait', () => {
  describe('over a run of the gate', () => {
    it('prints one line while the run goes on — still running, its seconds, the members that have ended — and exits 4', async () => {
      const { waiting } = await held();
      expect(waiting.lines).toHaveLength(1);
      expect(waiting.lines[0]).toMatch(/^still running · \d+ s · C[12]( C[125])*$/);
      expect(waiting.lines[0]).toContain('C1');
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
    it('waits for as long as it is given, then prints still running with the members whose lines the report holds, and exits 4', async () => {
      const { home, path } = written({ 'chunk-x.1.txt': [first(process.pid), 'ended: C1 types  pass  2 files · 0 errors · 1.0 s', 'ended: C4 load  pass  a line · 2.0 s'] });
      const started = Date.now();
      const reply = await waitIn(home, 1, path('chunk-x.1.txt'));
      expect(Date.now() - started).toBeGreaterThanOrEqual(1000);
      expect(reply.lines).toEqual([expect.stringMatching(/^still running · \d+ s · C1 C4$/)]);
      expect(reply.code).toBe(4);
    }, 60_000);

    it('says that no member has ended where the report holds no such line', async () => {
      const { home } = written({ 'chunk-x.1.txt': [first(process.pid)] });
      const reply = await waitIn(home, 1);
      expect(reply.lines).toEqual([expect.stringMatching(/^still running · \d+ s · no member has ended$/)]);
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
