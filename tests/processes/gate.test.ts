import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { below, call, committedTree, emptyFolder, first, removeFolders, reported, reportOf, steeredTree, waitIn, written, type Printed } from '../../tools/gate/scratch';

/**
 * Tests of `gate` that start it as a process many times over: the report `gate member` and `gate test` write and what
 * `gate wait` reads of it, what a red test said in the lines of C2 and of `gate test`, and the two Vitest runs of C2
 * where one ends in an error. They are in this folder, whose files a gate runs one at a time after every other test
 * file, so that the processes they start take no processor from a test file that runs beside others.
 */

const seconds = / · \d+\.\d s$/;

/** What `make` gives, made once, when a test first reads it. */
function once<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;
  return () => (made ??= make());
}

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

/**
 * A tree with two red tests, one whose assertion fails and one that does not end in its time: the gate over it, C2
 * asked for alone, and `gate test` over the file.
 */
const spoken = once(async () => {
  const root = committedTree({
    ...packaged,
    'src/said.spec.ts': "import { expect, it } from 'vitest';\nimport { double } from './double';\n\nit('is twelve', () => {\n  expect(double(4)).toBe(12);\n});\n\nit('never ends', () => new Promise(() => {}), 50);\n",
  });
  const gate = (...args: string[]): Promise<Printed> => call('gate', args, { root });
  const [chunk, phase, C2, test] = await Promise.all([gate('chunk', 'held'), gate('phase', 'M9-P0'), gate('member', 'C2').then(below), gate('test', 'src/said.spec.ts').then(below)]);
  return { chunk, phase, C2, test };
});

afterAll(removeFolders);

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

  describe('over a report with no exit line, whose pid is alive', () => {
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
  });
});

describe('gate member', () => {
  describe('a red test, in the lines of C2 and of gate test', () => {
    const twelve = 'red: src/said.spec.ts > is twelve · expected 8 to be 12';
    const endless = 'red: src/said.spec.ts > never ends · Test timed out in 50ms.';
    const under = [`   → ${twelve}   rerun: pnpm vitest run src/said.spec.ts -t "is twelve"`, `   → ${endless}   rerun: pnpm vitest run src/said.spec.ts -t "never ends"`];

    it('ends with what it said, cut to one line, under the C2 line of gate chunk: what an assertion expected, and the time a test did not end in', async () => {
      const { chunk } = await spoken();
      expect(reported(chunk, 'C2')[0]).toContain('C2 unit  FAIL  5 run (baseline 1) · 2 failed · 0 skipped');
      expect(reported(chunk, 'C2').slice(1)).toEqual(under);
      expect(chunk.code).toBe(1);
    }, 120_000);

    it('reads the same under the P1 line of gate phase, whose failures are those of C2, and under C2 asked for alone', async () => {
      const { phase, C2 } = await spoken();
      expect(reported(phase, 'P1').slice(1)).toEqual(under);
      expect(C2.out.slice(1)).toEqual(under);
    }, 120_000);

    it('reads the same in gate test, one line for each above the count: no second line of what a test said', async () => {
      const { test } = await spoken();
      expect(test.out.slice(0, -1)).toEqual([twelve, endless]);
      expect(test.out.at(-1)).toMatch(/^2 red of 2 run · \d+\.\d s$/);
      expect(test.code).toBe(1);
    }, 120_000);
  });
});

describe('the test files under tests/processes, which hold a real process to a time, in the run of every test that a gate makes', () => {
  it.each([
    ['the run over tests/processes, the second of the two', 'tests/processes/stray.test.ts', 'src/fine.spec.ts'],
    ['the run over every other test file, the first of the two', 'src/stray.spec.ts', 'tests/processes/fine.test.ts'],
  ])('fail the run where %s ends in an error after its tests passed: the FAIL line of C2 with no failed test, how Vitest exited under it, and exit 1', async (_, stray, fine) => {
    const test = (title: string, body: string): string => `import { expect, it } from 'vitest';\n\nit('${title}', () => {\n${body}  expect(1 + 1).toBe(2);\n});\n`;
    const root = committedTree({
      'package.json': '{ "private": true, "type": "module" }\n',
      'vitest.config.ts': "import { defineConfig } from 'vitest/config';\n\nexport default defineConfig({ test: { include: ['src/**/*.spec.ts', 'tests/**/*.test.ts'] } });\n",
      [stray]: test('passes, and leaves a rejection nobody handles', "  void Promise.reject(new Error('nobody handles this'));\n"),
      [fine]: test('passes', ''),
    });
    const C2 = await call('gate', ['member', 'C2'], { root }).then(below);
    expect(C2.out[0]).toContain('C2 unit  FAIL  5 run (baseline 1) · 0 failed · 0 skipped');
    expect(C2.out.slice(1)).toEqual(['   → Vitest exited 1, and its report names no failed test   rerun: pnpm test']);
    expect(C2.code).toBe(1);
  }, 120_000);
});
