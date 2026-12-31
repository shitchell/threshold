import { chmodSync, cpSync, existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { below, call, committedTree, emptyFolder, git, removeFolders, type Printed } from './scratch';

const repository = fileURLToPath(new URL('../..', import.meta.url));

/** What makes a tree a package, as this repository is one: Vitest then keeps its own cache under `node_modules`, which is no file of the tree. */
const packaged = { 'package.json': '{ "private": true, "type": "module" }\n' };

const seconds = / · \d+\.\d s$/;
/** Lines with the seconds taken off each: what two calls over one tree must agree on. */
const timeless = (lines: string[]): string[] => lines.map((line) => line.replace(seconds, ''));
/** Those lines without the count of test files, which ends the line of a list that was asked for alone: what is left is the gate's line. */
const uncounted = (lines: string[]): string[] => timeless(lines).map((line) => line.replace(/ · \d+ test files run$/, ''));

/** What `gate chunk` or `gate phase` printed for one member: its line, and the failures under it. */
function reported(gate: Printed, id: string): string[] {
  const from = gate.out.slice(gate.out.findIndex((line) => line.startsWith(`${id} `)));
  return from.filter((_, at) => at === 0 || from.slice(1, at + 1).every((line) => line.startsWith('   → ')));
}

/** What `make` gives, made once, when a test first reads it: a test that `-t` leaves out pays for none of its calls. */
function once<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;
  return () => (made ??= make());
}

/** The fixture tree, where every member that has a subject holds: the gate over it, and each member asked for alone. */
const holding = once(async () => {
  const root = committedTree(packaged);
  const gate = (...args: string[]): Promise<Printed> => call('gate', args, { root });
  const [chunk, phase, C1, C2, C3, C4, C5, P2, P3] = await Promise.all([
    gate('chunk', 'held'),
    gate('phase', 'M9-P0'),
    gate('member', 'C1').then(below),
    gate('member', 'C2').then(below),
    gate('member', 'C3').then(below),
    gate('member', 'C4', 'held').then(below),
    gate('member', 'C5', 'held').then(below),
    gate('member', 'P2', 'M9-P0').then(below),
    gate('member', 'P3').then(below),
  ]);
  return { root, chunk, phase, C1, C2, C3, C4, C5, P2, P3 };
});

/** A tree whose C4 has a subject — one fixture to refuse, checked by this repository's text client — and C4 asked for alone. */
const loading = once(() => {
  const fixture = 'tests/fixtures/refused/no-spine/bare/game.ts';
  const root = committedTree({
    'tools/gate.subjects.json': '{ "C3": false, "C4": true, "P3": false }\n',
    'bin/threshold': `#!/bin/sh\nexec "${join(repository, 'bin/threshold')}" "$@"\n`,
    [fixture]: readFileSync(join(repository, fixture), 'utf8'),
  });
  chmodSync(join(root, 'bin/threshold'), 0o755);
  return call('gate', ['member', 'C4'], { root }).then(below);
});

/**
 * A tree with a break for each member: a type error for C1, a baseline above what runs for C2, a file where C4
 * reads the folder of the Games, and for C5 the list `ghost`, which names a test nobody wrote.
 */
const breaking = once(async () => {
  const root = committedTree({
    ...packaged,
    'src/wrong.ts': "export const wrong: number = 'a word';\n",
    '.ai/gate-baseline.json': '{ "C2": { "run": 9 } }\n',
    'tools/gate.subjects.json': '{ "C3": false, "C4": true, "P3": false }\n',
    games: 'a file, where C4 reads a folder\n',
  });
  const gate = (...args: string[]): Promise<Printed> => call('gate', args, { root });
  const [chunk, C1, C2, C4, C5] = await Promise.all([gate('chunk', 'ghost'), gate('member', 'C1').then(below), gate('member', 'C2').then(below), gate('member', 'C4').then(below), gate('member', 'C5', 'ghost').then(below)]);
  return { root, chunk, C1, C2, C4, C5 };
});

/**
 * A tree with a test file that no list names: when it is loaded it adds a line to the file `LOADED` names, and then
 * throws. Each call names a file of its own, which is there exactly where that call loaded the test file. The list
 * `nowhere` names a test file nobody wrote, and a folder that holds every test file of the tree.
 */
const unnamed = once(async () => {
  const root = committedTree({
    ...packaged,
    'src/unnamed.spec.ts': "import { appendFileSync } from 'node:fs';\n\nappendFileSync(process.env.LOADED ?? '', 'loaded\\n');\nthrow new Error('no list names this file');\n",
    'tests/acceptance/nowhere.list': 'a test in a file nobody wrote\n  src/absent.spec.ts > is nowhere\n\na folder, where the file of the test goes\n  src > double > doubles a number\n',
  });
  const marks = emptyFolder();
  const gate = (mark: string, ...args: string[]): Promise<Printed> => call('gate', args, { root, env: { LOADED: join(marks, mark) } });
  const [chunk, C5, P2, nowhere] = await Promise.all([
    gate('chunk', 'chunk', 'held'),
    gate('C5', 'member', 'C5', 'held').then(below),
    gate('P2', 'member', 'P2', 'M9-P0').then(below),
    gate('nowhere', 'member', 'C5', 'nowhere').then(below),
  ]);
  return { chunk, C5, P2, nowhere, loaded: (mark: string): boolean => existsSync(join(marks, mark)) };
});

/**
 * A tree with four red tests and a test file that does not load. One of the red tests is the one the lists `held`
 * and `M9-P0` name, for `double` triples here; the other three are in a file no list names.
 */
const reddened = once(async () => {
  const root = committedTree({
    ...packaged,
    'src/double.ts': 'export const double = (n: number): number => n * 3;\n',
    'src/five.spec.ts': "import { expect, it } from 'vitest';\n\nit.each([1, 2, 3])('is five, given %i', (n) => {\n  expect(n).toBe(5);\n});\n",
    'src/unloaded.spec.ts': "throw new Error('it does not load');\n",
  });
  const gate = (...args: string[]): Promise<Printed> => call('gate', args, { root });
  const [chunk, phase, C2, C5, P2] = await Promise.all([gate('chunk', 'held'), gate('phase', 'M9-P0'), gate('member', 'C2').then(below), gate('member', 'C5', 'held').then(below), gate('member', 'P2', 'M9-P0').then(below)]);
  return { chunk, phase, C2, C5, P2 };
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

/** One cycle of `bite` whose check is `gate member C1`: the break is a type error in the one source file of the fixture tree. */
const bitten = once(() =>
  call('bite', ['C1 types', '--in', 'src/double.ts', '--replace', 'n * 2', "'two'", '--by', `"${join(repository, 'bin/gate')}" member C1`], { root: committedTree(packaged) }),
);

const misuses: [given: string, args: string[]][] = [
  ['no member id', ['member']],
  ['a member id that does not exist', ['member', 'C9']],
  ['C5 without a chunk id', ['member', 'C5']],
  ['P2 without a phase', ['member', 'P2']],
  ['P2 with a chunk id that is no phase', ['member', 'P2', 'held']],
  ['P1', ['member', 'P1']],
  ['P1 with a phase', ['member', 'P1', 'M9-P0']],
  ['P4', ['member', 'P4']],
  ['P4 with a phase', ['member', 'P4', 'M9-P0']],
  ['--accept where the chunk id goes', ['member', 'C2', '--accept']],
  ['--accept after the chunk id', ['member', 'C2', 'held', '--accept']],
  ['--serial', ['member', 'C1', '--serial']],
  ['a path where the chunk id goes', ['member', 'C1', '../held']],
];

/** Every misuse, over a tree in which each of these members could run. */
const misused = once(async () => {
  const root = committedTree();
  return Promise.all(misuses.map(([, args]) => call('gate', args, { root })));
});

/**
 * A copy of this repository's tools to which the files of two members have been added, as a later chunk adds them —
 * nothing else in it is changed — and those two members asked for over a tree that switches them on.
 */
const arrived = once(async () => {
  const tools = emptyFolder();
  for (const path of ['bin', 'tools', 'package.json']) cpSync(join(repository, path), join(tools, path), { recursive: true });
  symlinkSync(join(repository, 'node_modules'), join(tools, 'node_modules'));
  writeFileSync(join(tools, 'tools/gate/members/C3.ts'), "export default (ask: { id: string }) => ({ state: 'pass', detail: `the file that arrived was asked for ${ask.id}`, failures: [] });\n");
  writeFileSync(
    join(tools, 'tools/gate/members/P3.ts'),
    "export default (ask: { id: string }) => ({ state: 'fail', detail: `the file that arrived was asked for ${ask.id}`, failures: [{ what: 'a transcript differs', rerun: 'threshold run one.scn' }] });\n",
  );
  const root = committedTree({ 'tools/gate.subjects.json': '{ "C3": true, "C4": false, "P3": true }\n' });
  const [C3, P3] = await Promise.all([call('gate', ['member', 'C3', 'held'], { root, tools }).then(below), call('gate', ['member', 'P3', 'M9-P0'], { root, tools }).then(below)]);
  return { C3, P3 };
});

afterAll(removeFolders);

describe('gate member', () => {
  describe('asked for a member that holds', () => {
    it('prints for C1 and C2 the line gate chunk prints for that member over the same tree, each ending in its seconds', async () => {
      const ran = await holding();
      expect(ran.C1.out[0]).toContain('C1 types  pass  2 files · 0 errors');
      expect(ran.C2.out[0]).toContain('C2 unit  pass  3 run (baseline 1) · 0 failed · 0 skipped');
      for (const id of ['C1', 'C2'] as const) {
        expect(timeless(ran[id].out)).toEqual(timeless(reported(ran.chunk, id)));
        expect(ran[id].out[0]).toMatch(seconds);
      }
    }, 120_000);

    it('prints for C4, where the tree switches it on, the one line of what the tree\'s text client accepted and refused, and exits 0', async () => {
      const C4 = await loading();
      expect(timeless(C4.lines)).toEqual(['C4 load  pass  0 of 0 accepted · 1 of 1 fixtures refused as expected']);
      expect(C4.lines[0]).toMatch(seconds);
      expect(C4.code).toBe(0);
    }, 60_000);

    it('prints below the line that names its report that one line and nothing else, as output or as an error: no line of another member, no aggregate, no line as the member ends', async () => {
      const ran = await holding();
      for (const id of ['C1', 'C2', 'C5', 'P2'] as const) {
        expect(ran[id].lines).toHaveLength(1);
        expect(ran[id].lines).toEqual(ran[id].out);
      }
    }, 120_000);

    it('exits 0', async () => {
      const ran = await holding();
      expect([ran.C1.code, ran.C2.code, ran.C5.code, ran.P2.code]).toEqual([0, 0, 0, 0]);
    }, 120_000);
  });

  describe('asked for C5 or P2, which makes a run of its own over the test files its lists name', () => {
    it('prints for C5 the line gate chunk prints for it over the same tree, with the count of test files run before its seconds', async () => {
      const ran = await holding();
      expect(timeless(ran.C5.out)).toEqual(['C5 proof  pass  2 of 2 lines of held.list have a passing test · 1 test files run']);
      expect(uncounted(ran.C5.out)).toEqual(timeless(reported(ran.chunk, 'C5')));
      expect(ran.C5.out[0]).toMatch(seconds);
      expect(ran.C5.code).toBe(0);
    }, 120_000);

    it('prints for P2 the line gate phase prints for it over the same tree, both lists judged by one run, with the count of test files run before its seconds', async () => {
      const ran = await holding();
      expect(timeless(ran.P2.out)).toEqual(['P2 acceptance  pass  1 of 1 lines of M9-P0.list have a passing test · 1 of 1 lines of M9.list have a passing test · 1 test files run']);
      expect(uncounted(ran.P2.out)).toEqual(timeless(reported(ran.phase, 'P2')));
      expect(ran.P2.out[0]).toMatch(seconds);
      expect(ran.P2.code).toBe(0);
    }, 120_000);

    it('does not run a test file that no id of the list names: one that throws when it is loaded is not loaded, and C5 and P2 pass and exit 0', async () => {
      const ran = await unnamed();
      expect([ran.loaded('C5'), ran.loaded('P2')]).toEqual([false, false]);
      expect(timeless(ran.C5.lines)).toEqual(['C5 proof  pass  2 of 2 lines of held.list have a passing test · 1 test files run']);
      expect(timeless(ran.P2.lines)).toEqual(['P2 acceptance  pass  1 of 1 lines of M9-P0.list have a passing test · 1 of 1 lines of M9.list have a passing test · 1 test files run']);
      expect([ran.C5.code, ran.P2.code]).toEqual([0, 0]);
    }, 120_000);

    it('leaves gate chunk as it was: over that tree it loads the file and fails at C2 and nowhere else, and its C5 line passes with no count of test files', async () => {
      const ran = await unnamed();
      expect(ran.loaded('chunk')).toBe(true);
      expect(reported(ran.chunk, 'C2')[0]).toContain('C2 unit  FAIL  3 run (baseline 1) · 1 failed · 0 skipped');
      expect(reported(ran.chunk, 'C2')[1]).toContain('not loaded: src/unnamed.spec.ts: no list names this file');
      expect(timeless(reported(ran.chunk, 'C5'))).toEqual(['C5 proof  pass  2 of 2 lines of held.list have a passing test']);
      expect(ran.chunk.out.at(-1)).toMatch(/^gate chunk held: FAIL · 1 of 5 failed · 2 skipped · load \d+\.\d$/);
      expect(ran.chunk.code).toBe(1);
    }, 120_000);

    it('fails the line whose id names a file nobody wrote, or a folder, and runs no test file for it', async () => {
      const ran = await unnamed();
      expect(timeless(ran.nowhere.lines)).toEqual([
        'C5 proof  FAIL  0 of 2 lines of nowhere.list have a passing test · 0 test files run',
        '   → src/absent.spec.ts > is nowhere is not a test that ran   rerun: pnpm vitest run src/absent.spec.ts',
        '   → src > double > doubles a number is not a test that ran   rerun: pnpm vitest run src',
      ]);
      expect(ran.loaded('nowhere')).toBe(false);
      expect(ran.nowhere.code).toBe(1);
    }, 120_000);

    it('fails the line whose id names no test in its file, with the line gate chunk prints for it but for the count', async () => {
      const ran = await breaking();
      expect(timeless(ran.C5.out)[0]).toBe('C5 proof  FAIL  1 of 2 lines of ghost.list have a passing test · 1 test files run');
      expect(ran.C5.out[1]).toContain('src/double.spec.ts > double > a test nobody wrote is not a test that ran');
      expect(uncounted(ran.C5.out)).toEqual(timeless(reported(ran.chunk, 'C5')));
    }, 120_000);

    it('prints the FAIL line of C5 first where a test its list names is red, then that test and the command that reruns it, and exits 1', async () => {
      const { C5 } = await reddened();
      expect(timeless(C5.lines)).toEqual([
        'C5 proof  FAIL  1 of 2 lines of held.list have a passing test · 1 test files run',
        '   → src/double.spec.ts > double > doubles a number failed   rerun: pnpm vitest run src/double.spec.ts -t "double doubles a number"',
      ]);
      expect(C5.code).toBe(1);
    }, 120_000);

    it('judges each line under that red test as the gate does: the lines gate chunk prints for C5 and gate phase for P2, but for the count', async () => {
      const ran = await reddened();
      expect(uncounted(ran.C5.out)).toEqual(timeless(reported(ran.chunk, 'C5')));
      expect(timeless(ran.P2.out)[0]).toBe('P2 acceptance  FAIL  0 of 1 lines of M9-P0.list have a passing test · 1 of 1 lines of M9.list have a passing test · 1 test files run');
      expect(uncounted(ran.P2.out)).toEqual(timeless(reported(ran.phase, 'P2')));
      expect(ran.P2.code).toBe(1);
    }, 120_000);
  });

  describe('asked for C2 when more than three of its tests are red', () => {
    it('prints under its FAIL line one line for every red test, named as gate test names it, with what it said, and the command that reruns it', async () => {
      const { C2 } = await reddened();
      expect(C2.out[0]).toContain('C2 unit  FAIL  6 run (baseline 1) · 5 failed · 0 skipped');
      expect(C2.out.filter((line) => line.startsWith('   → red: ')).sort()).toEqual([
        '   → red: src/double.spec.ts > double > doubles a number · expected 12 to be 8   rerun: pnpm vitest run src/double.spec.ts -t "double doubles a number"',
        '   → red: src/five.spec.ts > is five, given 1 · expected 1 to be 5   rerun: pnpm vitest run src/five.spec.ts -t "is five, given 1"',
        '   → red: src/five.spec.ts > is five, given 2 · expected 2 to be 5   rerun: pnpm vitest run src/five.spec.ts -t "is five, given 2"',
        '   → red: src/five.spec.ts > is five, given 3 · expected 3 to be 5   rerun: pnpm vitest run src/five.spec.ts -t "is five, given 3"',
      ]);
    }, 120_000);

    it('prints one line for the file that did not load as well, and nothing else: five lines under its own, and it exits 1', async () => {
      const { C2 } = await reddened();
      expect(C2.out.filter((line) => line.startsWith('   → not loaded: src/unloaded.spec.ts: it does not load   rerun: '))).toHaveLength(1);
      expect(C2.out).toHaveLength(6);
      expect(C2.lines).toEqual(C2.out);
      expect(C2.code).toBe(1);
    }, 120_000);

    it('prints in gate chunk, over the same tree, the same C2 line and under it three of those lines and no more: there too a red test is named with what it said', async () => {
      const ran = await reddened();
      const gates = reported(ran.chunk, 'C2');
      expect(timeless(gates)[0]).toBe(timeless(ran.C2.out)[0]);
      expect(gates).toHaveLength(4);
      for (const line of gates.slice(1)) {
        expect(line).toMatch(/^   → red: src\/\w+\.spec\.ts > .* · expected \d+ to be \d+   rerun: pnpm vitest run src\//);
        expect(ran.C2.out).toContain(line);
      }
    }, 120_000);
  });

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

  describe('asked for a member that tools/gate.subjects.json switches off', () => {
    it('prints the line the gate prints for it, skipped-no-subject and no seconds, and nothing else', async () => {
      const ran = await holding();
      expect(ran.C3.lines).toEqual(['C3 scenarios  skipped-no-subject  switched off in tools/gate.subjects.json']);
      expect(ran.C3.lines).toEqual(reported(ran.chunk, 'C3'));
      expect(ran.P3.lines).toEqual(['P3 real processes  skipped-no-subject  switched off in tools/gate.subjects.json']);
      expect(ran.P3.lines).toEqual(reported(ran.phase, 'P3'));
      expect(ran.C4.lines).toEqual(reported(ran.chunk, 'C4'));
    }, 120_000);

    it('exits 3, with a chunk id after the member and with none', async () => {
      const ran = await holding();
      expect([ran.C3.code, ran.P3.code, ran.C4.code]).toEqual([3, 3, 3]);
    }, 120_000);
  });

  describe('asked for a member that a break in the tree makes fail', () => {
    it('prints the FAIL line of that member first, of all it writes', async () => {
      const ran = await breaking();
      expect(ran.C1.lines[0]).toContain('C1 types  FAIL  3 files · 1 errors');
      expect(ran.C2.lines[0]).toContain('C2 unit  FAIL  3 run (baseline 9) · 0 failed · 0 skipped');
      expect(ran.C5.lines[0]).toContain('C5 proof  FAIL  1 of 2 lines of ghost.list have a passing test');
    }, 120_000);

    it('prints under it each failure and the command that reruns it, as gate chunk prints them under that member for the same tree, and nothing else', async () => {
      const ran = await breaking();
      expect(ran.C1.out[1]).toContain("error TS2322: Type 'string' is not assignable to type 'number'.   rerun: pnpm typecheck");
      expect(ran.C2.out[1]).toContain('3 ran, fewer than the baseline of 9   rerun: pnpm test');
      expect(ran.C5.out[1]).toContain('src/double.spec.ts > double > a test nobody wrote is not a test that ran   rerun: pnpm vitest run src/double.spec.ts');
      for (const id of ['C1', 'C2', 'C5'] as const) {
        expect(ran[id].out).toHaveLength(2);
        expect(uncounted(ran[id].out)).toEqual(timeless(reported(ran.chunk, id)));
        expect(ran[id].lines).toEqual(ran[id].out);
      }
    }, 120_000);

    it('reports a member that ends by throwing as FAIL with what it threw, as gate chunk does', async () => {
      const ran = await breaking();
      expect(ran.C4.lines[0]).toContain('C4 load  FAIL  it ended by throwing: ENOTDIR');
      expect(timeless(ran.C4.lines)).toEqual(timeless(reported(ran.chunk, 'C4')));
    }, 120_000);

    it('exits 1', async () => {
      const ran = await breaking();
      expect([ran.C1.code, ran.C2.code, ran.C4.code, ran.C5.code]).toEqual([1, 1, 1, 1]);
    }, 120_000);

    it("gives bite a check that goes red under the break and green without it: --by 'gate member C1' records the cycle, and its red line is the last line that member printed, the failure under its own line", async () => {
      const bite = await bitten();
      expect(bite.out).toHaveLength(1);
      expect(bite.out[0]).toMatch(/^broken → red:\s+→ src\/double\.ts\(\d+,\d+\): error TS2322: .*   rerun: pnpm typecheck · restored → green, file identical · recorded in /);
      expect(bite.code).toBe(0);
    }, 120_000);
  });

  describe('as a report and never the gate', () => {
    it('raises no baseline, though more tests ran and passed than the baseline holds', async () => {
      const ran = await holding();
      expect(ran.C2.out[0]).toContain('3 run (baseline 1)');
      expect(JSON.parse(readFileSync(join(ran.root, '.ai/gate-baseline.json'), 'utf8'))).toEqual({ C2: { run: 1 } });
    }, 120_000);

    it('writes no file of the tree, whether the member holds or fails', async () => {
      const [held, broken] = [await holding(), await breaking()];
      expect([held.C1.code, held.C2.code, broken.C1.code, broken.C2.code]).toEqual([0, 0, 1, 1]);
      expect(git(held.root, 'status', '--porcelain')).toEqual([]);
      expect(git(broken.root, 'status', '--porcelain')).toEqual([]);
    }, 120_000);
  });

  describe('asked for something it does not do', () => {
    it.each(misuses.map(([given], at) => [given, at] as const))('prints one line, the usage line, which names gate member, and exits 2, given %s', async (_, at) => {
      const reply = (await misused())[at];
      expect(reply?.lines).toHaveLength(1);
      expect(reply?.lines[0]).toMatch(/^usage: gate chunk .* · gate member <member id> \[<chunk id or phase>\] · /);
      expect(reply?.code).toBe(2);
    }, 60_000);

    it('prints the usage line whole, in which gate member takes a member id and a chunk id or phase, and no other word', async () => {
      const reply = (await misused())[0];
      expect(reply?.lines[0]).toBe(
        "usage: gate chunk <id> [--accept] [--serial] · gate phase <phase> [--cold <home>] [--serial] · gate member <member id> [<chunk id or phase>] · gate wait [<report>] (exit 4: still running) · gate friction <phase> [--check] · gate test <file or folder…> [-t '<part of a test name>'] · chunk, phase, member and test print report: <path> first, and gate wait <path> reads it: what has ended, what still runs · GATE_BOUND=<the seconds a member may take: 900> · GATE_WAIT=<the seconds a wait may take: 150 at most>",
      );
    }, 60_000);

    it('exits 2 with one line that names the missing file, as the gate does, in a tree that has no tools/gate.subjects.json', async () => {
      const root = emptyFolder();
      const reply = await call('gate', ['member', 'C1'], { root });
      expect(reply.lines).toEqual([expect.stringMatching(/^usage: gate member C1 · no tools\/gate\.subjects\.json in /)]);
      expect(reply.code).toBe(2);
    }, 60_000);
  });

  describe('asked for a member whose file arrived after gate member was built', () => {
    it('runs the file it finds under tools/gate/members, with no change to the tool, and hands it the chunk id', async () => {
      const { C3 } = await arrived();
      expect(timeless(C3.lines)).toEqual(['C3 scenarios  pass  the file that arrived was asked for held']);
      expect(C3.code).toBe(0);
    }, 60_000);

    it('runs P3 by its file as well, hands it the phase, and prints its failure under its FAIL line', async () => {
      const { P3 } = await arrived();
      expect(timeless(P3.lines)).toEqual(['P3 real processes  FAIL  the file that arrived was asked for M9-P0', '   → a transcript differs   rerun: threshold run one.scn']);
      expect(P3.code).toBe(1);
    }, 60_000);
  });
});
