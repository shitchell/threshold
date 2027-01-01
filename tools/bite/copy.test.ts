import { mkdirSync, readFileSync, readdirSync, readlinkSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { biteCall, committedTree, emptyFolder, git, removeFolders, scratchTree, type Reply } from '../gate/scratch';

const spec = (body: string): string => `import { expect, it } from 'vitest';\n${body}\n`;
const tripled = ['--in', 'src/double.ts', '--replace', 'n * 2', 'n * 3'];
const harmless = ['--in', 'src/double.ts', '--replace', 'n * 2', '2 * n'];
const made = '· made in a copy · nothing recorded';
const madeOfWorking = '· made in a copy of the working files · nothing recorded';
const says = 'grep -q "n \\* 2" src/double.ts';

/**
 * What each tree here commits beside the fixture's three tests: a `package.json` at its root, as the real tree has, so
 * that Vitest keeps its cache under `node_modules`; a second test of `double`; a package of the tree, under a scope,
 * with a test that imports it by name; and a test of where it runs.
 */
const files = {
  'package.json': '{ "private": true, "type": "module" }\n',
  'src/twice.spec.ts': spec("import { double } from './double';\nit('doubles twice', () => expect(double(double(1))).toBe(4));"),
  'lib/halve/package.json': '{ "name": "@tree/halve", "type": "module", "exports": "./index.ts" }\n',
  'lib/halve/index.ts': 'export const halve = (n: number): number => n / 2;\n',
  'src/halve.spec.ts': spec("import { halve } from '@tree/halve';\nit('halves through the package', () => expect(halve(4)).toBe(2));"),
  'src/place.spec.ts': spec(
    "it('runs as the copy', () => {\n  expect(process.env.GATE_ROOT).toBe(process.cwd());\n  expect(process.env.PATH?.split(':')[0]).toBe(`${process.cwd()}/bin`);\n});",
  ),
};
const alwaysRed = { 'src/always.spec.ts': spec("it('is red with no break', () => expect(1).toBe(2));") };
const notCommitted = { 'src/uncommitted.spec.ts': spec("it('is not in the commit', () => expect(1).toBe(2));") };
const edited = { 'src/double.ts': 'export const double = (n: number): number => n * 7;\n' };
const summed = { 'src/double.ts': 'export const double = (n: number): number => n + n;\n' };
const summedTripled = ['--in', 'src/double.ts', '--replace', 'n + n', 'n * 3'];
const ignoring = { '.gitignore': 'node_modules\nsrc/ignored.spec.ts\n' };
/** Three breaks for a `--breaks` file: one that two tests catch, one that no test catches, and one whose texts hold a second line. */
const triple = { in: 'src/double.ts', replace: 'n * 2', with: 'n * 3' };
const swap = { ...triple, with: '2 * n' };
const third = { in: 'lib/halve/index.ts', replace: '=> n / 2;\n', with: '=> n / 3;\n// and a second line\n' };
const madeTriple = 'break 1: src/double.ts · n * 2 → n * 3';
const madeThird = 'break 2: lib/halve/index.ts · => n / 2; → => n / 3;';
/** A test that passes whatever `double` gives, and leaves a rejection nobody handles when it is broken: Vitest then exits 1 with no test red. */
const lateError = {
  'src/late.spec.ts': spec(
    "import { double } from './double';\nit('passes, and leaves a rejection when double is broken', () => {\n  if (double(1) !== 2) void Promise.reject(new Error('nobody handles this'));\n});",
  ),
};
/** Working files that differ from the commit in each way a file can: two edited, one new, one new and ignored, one deleted. */
const standing = {
  ...summed,
  'src/halve.spec.ts': spec(
    "import { halve } from '@tree/halve';\nimport { double } from './double';\nit('halves through the package', () => expect(halve(4)).toBe(2));\nit('halves a double', () => expect(halve(double(3))).toBe(3));",
  ),
  'src/fresh.spec.ts': spec("import { double } from './double';\nit('doubles three', () => expect(double(3)).toBe(6));\nit('keeps zero', () => expect(double(0)).toBe(0));"),
  'src/ignored.spec.ts': spec("it('is ignored', () => expect(1).toBe(2));"),
  'src/twice.spec.ts': null,
};
/**
 * Two more tests of `double`, one that a break of `double` turns red and one that it cannot. Their names end in a
 * text which, read as a pattern and not as it is written, would take in every test of the tree.
 */
const named = {
  'src/named.spec.ts': spec("import { double } from './double';\nit('doubles five [by name]', () => expect(double(5)).toBe(10));\nit('keeps nought [by name]', () => expect(double(0)).toBe(0));"),
};
const byName = ['-t', '[by name]'];
const noName = ['-t', 'no such test name'];
/** A test file that writes into `notes`, each time a run loads it, what `src/double.ts` holds in that run. */
const noting = (notes: string): Record<string, string> => ({
  'src/noting.spec.ts': `import { appendFileSync, readFileSync } from 'node:fs';\nimport { it } from 'vitest';\nappendFileSync(${JSON.stringify(notes)}, readFileSync('src/double.ts', 'utf8'));\nit('notes what double holds', () => undefined);\n`,
});
/** What `notes` holds when one run loaded that file, and `src/double.ts` was then as committed. */
const oneRunUnbroken = 'export const double = (n: number): number => n * 2;\n';

interface Bite {
  reply: Reply;
  /** What the call left in its temporary folder, tsx's own cache aside. */
  left: string[];
  record: string;
  status: string[];
  /** Whether `src/double.ts` of the tree was written at all, even if it was put back. */
  written: boolean;
  /** What the tree's own `node_modules/.vite` holds, where Vitest keeps its cache: it starts empty. */
  cache: string[];
}

/**
 * One real `bite` with no test name, in a committed tree of its own, with what it left behind. An uncommitted file is
 * written after the commit, or deleted when its text is `null`. Given `under`, the tree
 * is two folders below it and the call's temporary folder is `under` itself: the copy is then as deep as the tree, and
 * the path from the tree to a file in `under` leads from the copy to that same file. Given `from`, the call is made in
 * that folder of the tree and not at its root.
 */
async function bite(
  args: string[],
  tree: { committed?: Record<string, string>; uncommitted?: Record<string, string | null>; under?: string; from?: string } = {},
): Promise<Bite> {
  let root = committedTree({ ...files, ...tree.committed });
  if (tree.under !== undefined) {
    mkdirSync(join(tree.under, 'holds'));
    renameSync(root, join(tree.under, 'holds/tree'));
    root = join(tree.under, 'holds/tree');
  }
  mkdirSync(join(root, 'node_modules/@tree'));
  symlinkSync('../../lib/halve', join(root, 'node_modules/@tree/halve'));
  rmSync(join(root, 'node_modules/.vite'), { force: true });
  mkdirSync(join(root, 'node_modules/.vite'));
  for (const [path, text] of Object.entries(tree.uncommitted ?? {})) {
    if (text === null) rmSync(join(root, path));
    else writeFileSync(join(root, path), text);
  }
  const [temporary, bites, source] = [tree.under ?? emptyFolder(), join(emptyFolder(), 'bites.md'), join(root, 'src/double.ts')];
  writeFileSync(bites, '');
  const before = statSync(source).mtimeMs;
  const reply = await biteCall(args, { root: join(root, tree.from ?? ''), env: { GATE_ROOT: root, BITES_FILE: bites, TMPDIR: temporary } });
  return {
    reply,
    left: readdirSync(temporary).filter((name) => !name.startsWith('tsx-')),
    record: readFileSync(bites, 'utf8'),
    status: git(root, 'status', '--porcelain'),
    written: statSync(source).mtimeMs !== before,
    cache: readdirSync(join(root, 'node_modules/.vite')),
  };
}

/** One real `bite` that is refused for its words alone, before it looks at the tree: a tree with no commit serves. */
const refused = (args: string[]): Promise<Reply> => biteCall(args, { root: scratchTree(), env: { TMPDIR: emptyFolder() } });

const blank: Bite = { reply: { code: null, lines: [] }, left: ['not run'], record: 'not run', status: ['not run'], written: true, cache: ['not run'] };

/** A file that holds `breaks` — as JSON, or a text as it is — in a folder of its own, outside every tree. */
function breaksFile(breaks: unknown): string {
  const path = join(emptyFolder(), 'breaks.json');
  writeFileSync(path, typeof breaks === 'string' ? breaks : JSON.stringify(breaks));
  return path;
}

/** The lines printed from the first that starts with `from` up to, and without, the first that starts with `to`. */
const between = (lines: string[], from: string, to: string): string[] =>
  lines.slice(
    lines.findIndex((line) => line.startsWith(from)),
    lines.findIndex((line) => line.startsWith(to)),
  );

/** A command that is `says`, and that in its run number `nth` kills the `bite` that runs it, which then writes nothing more. */
const killedIn = (nth: number): string => `echo run >> runs; test "$(grep -c run runs)" -lt ${nth} || kill -9 $PPID; ${says}`;

/** A process that a run leaves behind: its command line is longer than the 80 characters a `stopped:` line gives of it. */
const stray = `sleep 300${' 0'.repeat(40)}`;
/**
 * A command that leaves `stray` running, detached and in a session of its own, in the folder the command ran in. It
 * exits 9 when the stray of the run before is still alive, and is otherwise `says`.
 */
const leaving = `P=$(cat stray 2>/dev/null); (setsid sh -c 'echo $$ > stray.new; mv stray.new stray; exec ${stray}' &); until test "$(cat stray 2>/dev/null)" != "$P" && test "$(cat /proc/$(cat stray)/comm 2>/dev/null)" = sleep; do sleep 0.05; done; test -e "/proc/$P/cwd" && exit 9; ${says}`;
/** What a process does that writes `up` into `notes` when it runs, writes `term` there at each SIGTERM, and stays. */
const deaf = (notes: string): string =>
  `const fs = require("fs"); process.on("SIGTERM", () => fs.appendFileSync(${JSON.stringify(notes)}, "term\\n")); setTimeout(() => {}, 300000); fs.appendFileSync(${JSON.stringify(notes)}, "up\\n");`;
/** A command that leaves such a process running, detached, once it is up, and exits 1. */
const leavingDeaf = (notes: string): string =>
  `n=$(grep -c up ${notes} 2>/dev/null); (setsid ${process.execPath} -e '${deaf(notes)}' &); until test "$(grep -c up ${notes} 2>/dev/null)" -gt "\${n:-0}"; do sleep 0.05; done; exit 1`;
/** A test that leaves two processes behind, each in a session of its own: one whose working directory is the tree it ran in, one elsewhere whose command line names that tree. */
const leavingSpec = {
  'src/stray.spec.ts': spec(
    "import { spawn } from 'node:child_process';\nit('leaves two processes behind', () => {\n  spawn('sleep', ['300'], { detached: true, stdio: 'ignore' }).unref();\n  spawn('tail', ['-f', `${process.cwd()}/package.json`], { cwd: '/', detached: true, stdio: 'ignore' }).unref();\n});",
  ),
};
/** The `stopped:` lines of a reply, each as its process id and the command line it gives. */
const stopped = (reply: Reply): { pid: number; command: string }[] =>
  reply.lines.flatMap((line) => {
    const [, pid, command] = /^stopped: pid (\d+) · (.*)$/.exec(line) ?? [];
    return pid === undefined || command === undefined ? [] : [{ pid: Number(pid), command }];
  });
/** Whether a process is still alive: one that has ended, and waits only to be collected, has no working directory. */
const alive = ({ pid }: { pid: number }): boolean => {
  try {
    readlinkSync(`/proc/${pid}/cwd`);
    return true;
  } catch {
    return false;
  }
};
/** The lines of a reply, each process id written as N. */
const unnumbered = (reply: Reply): string[] => reply.lines.map((line) => line.replace(/^stopped: pid \d+/, 'stopped: pid N'));

describe('bite, given no test name', () => {
  let caught = blank;
  let missed = blank;
  let narrowed = blank;
  let nowhere = blank;
  let absent = blank;
  let packaged = blank;
  let redBefore = blank;
  let unloaded = blank;
  let outside = blank;
  let directory = blank;
  let unchanged = blank;
  let unknownWord = blank;
  let asItStands = blank;
  let byRed = blank;
  let byGreen = blank;
  let bySkipping = blank;
  let byAlreadyRed = blank;
  let byPlace = blank;
  let byWithFiles = blank;
  let byNoCommand = blank;
  let both = blank;
  let filtered = blank;
  let unmatched = blank;
  let filterWithBy: Reply = blank.reply;
  let filterNoPart: Reply = blank.reply;
  let filterNoPartAfter: Reply = blank.reply;
  let outsideFile = '';
  let unmatchedNotes = '';
  let uncommittedTree: Reply = blank.reply;
  let noRepository: Reply = blank.reply;

  beforeAll(async () => {
    const under = emptyFolder();
    outsideFile = join(under, 'outside.ts');
    writeFileSync(outsideFile, edited['src/double.ts']);
    unmatchedNotes = join(emptyFolder(), 'notes');
    [uncommittedTree, unknownWord, caught, missed, narrowed, nowhere, absent, packaged, redBefore, unloaded, outside, directory, unchanged] = await Promise.all([
      biteCall(tripled, { root: scratchTree(), env: { TMPDIR: emptyFolder() } }),
      bite(['--beside', 'true', ...tripled]),
      bite(tripled, { uncommitted: notCommitted }),
      bite(harmless),
      bite([...tripled, '--', 'src/twice']),
      bite([...tripled, '--', 'src/nothing']),
      bite(['--in', 'src/double.ts', '--replace', 'n * 7', 'n * 3'], { uncommitted: edited }),
      bite(['--in', 'lib/halve/index.ts', '--replace', 'n / 2', 'n / 3']),
      bite(harmless, { committed: alwaysRed }),
      bite(['--in', 'src/double.ts', '--replace', 'n * 2', 'n * * 2']),
      bite(['--in', outsideFile, '--replace', 'n * 7', 'n * 3'], { under }),
      bite(['--in', 'src', '--replace', 'n * 2', 'n * 3']),
      bite(['--in', 'src/double.ts', '--replace', 'n * 2', 'n * 2']),
    ]);
    [filtered, unmatched, noRepository, asItStands, byRed, byGreen, bySkipping, byAlreadyRed, byPlace, byWithFiles, byNoCommand, both, filterWithBy, filterNoPart, filterNoPartAfter] = await Promise.all([
      bite(['--uncommitted', ...byName, ...summedTripled], { committed: alwaysRed, uncommitted: { ...summed, ...named } }),
      bite([...tripled, '--', 'src/noting', 'src/twice', ...noName], { committed: noting(unmatchedNotes) }),
      biteCall(['--uncommitted', ...tripled], { root: scratchTree(), env: { TMPDIR: emptyFolder() } }),
      bite(['--uncommitted', ...summedTripled], { committed: ignoring, uncommitted: standing }),
      bite([...tripled, '--by', `${says} || exit 7`]),
      bite([...tripled, '--by', 'test -f src/double.ts']),
      bite([...tripled, '--by', `${says} || exit 3`]),
      bite([...tripled, '--by', 'test -f src/nothing.ts']),
      bite([...tripled, '--by', `test "$GATE_ROOT" = "$(pwd -P)" && test "\${PATH%%:*}" = "$GATE_ROOT/bin" && ${says}`]),
      bite([...tripled, '--by', 'true', '--', 'src/twice']),
      bite([...tripled, '--by']),
      bite(['--uncommitted', ...summedTripled, '--by', 'grep -q "n + n" src/double.ts'], { uncommitted: summed }),
      refused([...tripled, '--by', says, ...byName]),
      refused([...tripled, '-t']),
      refused([...tripled, '--', 'src/twice', '-t']),
    ]);
  }, 300_000);

  afterAll(removeFolders);

  describe('with a break that tests catch', () => {
    it('ends the red line of a test with the first line of what the test said, as gate test prints it', () => {
      expect(caught.reply.lines.filter((line) => line.startsWith('red: ')).sort()).toEqual(['red: src/double.spec.ts > double > doubles a number · expected 12 to be 8', 'red: src/twice.spec.ts > doubles twice · expected 9 to be 4']);
    });

    it('prints one red line for each test the break turned red, and none for a test that stayed green', () => {
      expect(caught.reply.lines).toContain('red: src/double.spec.ts > double > doubles a number · expected 12 to be 8');
      expect(caught.reply.lines).toContain('red: src/twice.spec.ts > doubles twice · expected 9 to be 4');
      expect(caught.reply.lines.filter((line) => line.startsWith('red'))).toHaveLength(2);
    });

    it('ends with the count line', () => {
      expect(caught.reply.lines.at(-1)).toBe(`2 red of 6 run ${made}`);
    });

    it('exits 0', () => {
      expect(caught.reply.code).toBe(0);
    });

    it('runs the committed tree: a test that is in the tree and not in its commit is not run', () => {
      expect(caught.status).toEqual(['?? src/uncommitted.spec.ts']);
      expect(caught.reply.lines.join('\n')).not.toContain('uncommitted');
      expect(caught.reply.lines.at(-1)).toContain('of 6 run');
    });

    it('runs the tests as the copy: its own bin first on PATH, and GATE_ROOT naming it', () => {
      expect(caught.reply.lines.join('\n')).not.toContain('runs as the copy');
      expect(caught.reply.lines.at(-1)).toContain('2 red of 6 run');
    });

    it('writes no file of the tree, records nothing and leaves no copy behind', () => {
      expect(caught.written).toBe(false);
      expect(caught.cache).toEqual([]);
      expect(caught.status).toEqual(['?? src/uncommitted.spec.ts']);
      expect(caught.record).toBe('');
      expect(caught.left).toEqual([]);
    });
  });

  describe('with a break in a package of the tree that a test imports by name', () => {
    it('breaks the copy of the package, so the test goes red', () => {
      expect(packaged.reply.lines).toContainEqual(expect.stringMatching(/^red: src\/halve\.spec\.ts > halves through the package · expected \S+ to be 2$/));
      expect(packaged.reply.lines.at(-1)).toBe(`1 red of 6 run ${made}`);
      expect(packaged.reply.code).toBe(0);
    });
  });

  describe('with a break that no test catches', () => {
    it('prints the count line alone, with 0 red', () => {
      expect(missed.reply.lines).toEqual([`0 red of 6 run ${made}`]);
    });

    it('exits 1', () => {
      expect(missed.reply.code).toBe(1);
    });
  });

  describe('with a test that is red in the copy without the break', () => {
    it('names it as red without the break, and does not count it', () => {
      expect(redBefore.reply.lines).toContain('red without the break: src/always.spec.ts > is red with no break');
      expect(redBefore.reply.lines.at(-1)).toBe(`0 red of 7 run, 1 red without the break ${made}`);
    });

    it('exits 1: the break turned nothing red', () => {
      expect(redBefore.reply.code).toBe(1);
    });
  });

  describe('with a break that keeps test files from loading', () => {
    it('names each file as one that did not load, and counts it apart from the tests', () => {
      expect(unloaded.reply.lines.filter((line) => line.startsWith('did not load: src/double.spec.ts: '))).toHaveLength(1);
      expect(unloaded.reply.lines.filter((line) => line.startsWith('did not load: src/twice.spec.ts: '))).toHaveLength(1);
      expect(unloaded.reply.lines.at(-1)).toBe(`0 red of 2 run, 2 did not load ${made}`);
    });

    it('exits 0: the break was caught', () => {
      expect(unloaded.reply.code).toBe(0);
    });
  });

  describe('given test files or folders after --', () => {
    it('runs only those', () => {
      expect(narrowed.reply.lines).toEqual(['red: src/twice.spec.ts > doubles twice · expected 9 to be 4', `1 red of 1 run ${made}`]);
      expect(narrowed.reply.code).toBe(0);
    });

    it('exits 2 when they hold no test, and leaves no copy behind', () => {
      expect(nowhere.reply.code).toBe(2);
      expect(nowhere.reply.lines.join('\n')).toContain('no test ran for src/nothing');
      expect(nowhere.left).toEqual([]);
    });
  });

  describe('given --uncommitted', () => {
    it('copies each tracked file as it is on disk: the text to replace is looked for in the working file', () => {
      expect(asItStands.reply.lines).toContain('red: src/double.spec.ts > double > doubles a number · expected 12 to be 8');
      expect(asItStands.reply.code).toBe(0);
    });

    it('runs a test that was written into a committed test file and not committed, and names it when the break turns it red', () => {
      expect(asItStands.reply.lines).toContain('red: src/halve.spec.ts > halves a double · expected 4.5 to be 3');
    });

    it('copies an untracked file: a test that is not committed is run, and named when the break turns it red', () => {
      expect(asItStands.reply.lines).toContain('red: src/fresh.spec.ts > doubles three · expected 9 to be 6');
    });

    it('leaves out an untracked file that is ignored, and a file that was deleted', () => {
      expect(asItStands.reply.lines.join('\n')).not.toContain('ignored');
      expect(asItStands.reply.lines.join('\n')).not.toContain('twice');
      expect(asItStands.reply.lines.filter((line) => line.startsWith('red'))).toHaveLength(3);
    });

    it('ends with a count line that says the copy was of the working files', () => {
      expect(asItStands.reply.lines.at(-1)).toBe(`3 red of 8 run ${madeOfWorking}`);
    });

    it('makes its break, and writes no file of the tree, records nothing and leaves no copy behind', () => {
      expect(asItStands.reply.code).toBe(0);
      expect(asItStands.written).toBe(false);
      expect(asItStands.cache).toEqual([]);
      expect(asItStands.status).toEqual([' M src/double.ts', ' M src/halve.spec.ts', ' D src/twice.spec.ts', '?? src/fresh.spec.ts']);
      expect(asItStands.record).toBe('');
      expect(asItStands.left).toEqual([]);
    });
  });

  describe('given -t and a part of a test name', () => {
    it('runs only the tests whose name holds that text as it is written, without the break and under it, and counts only those: here before the break, in a copy of the working files', () => {
      expect(filtered.reply.lines).toEqual(['red: src/named.spec.ts > doubles five [by name] · expected 15 to be 10', `1 red of 2 run ${madeOfWorking}`]);
      expect(filtered.reply.code).toBe(0);
    });

    it('exits 1 with one line, which says that no test matched, when the text is in the name of no test: here after the test files that follow --', () => {
      expect(unmatched.reply.lines).toHaveLength(1);
      expect(unmatched.reply.lines[0]).toContain("no test matched 'no such test name'");
      expect(unmatched.reply.code).toBe(1);
    });

    it('makes no break when no test matched: its one run finds the file as committed, and it leaves no copy behind', () => {
      expect(readFileSync(unmatchedNotes, 'utf8')).toBe(oneRunUnbroken);
      expect(unmatched.written).toBe(false);
      expect(unmatched.record).toBe('');
      expect(unmatched.left).toEqual([]);
    });

    it('exits 2 with one line when -t is given beside --by, which names a command of its own', () => {
      expect(filterWithBy.code).toBe(2);
      expect(filterWithBy.lines).toHaveLength(1);
      expect(filterWithBy.lines[0]).toContain('-t goes with the tests');
    });

    it('exits 2 when -t has no text after it, before -- or after the test files', () => {
      expect([filterNoPart.code, filterNoPartAfter.code]).toEqual([2, 2]);
      expect(filterNoPart.lines.join('\n')).toContain('-t needs a part of a test name');
      expect(filterNoPartAfter.lines.join('\n')).toContain('-t needs a part of a test name');
    });

    it('names -t in its usage line', () => {
      expect(unknownWord.reply.lines.join('\n')).toContain("-t '<part of a test name>'");
    });
  });

  describe('given --by, where a command gives the verdict in place of the tests', () => {
    it('prints one red line with the command and its exit code, then the count line, when the break turned the command red', () => {
      expect(byRed.reply.lines).toEqual([`red: ${says} || exit 7 · exit 7`, `1 red of 1 run ${made}`]);
    });

    it('exits 0 when the break turned the command red', () => {
      expect(byRed.reply.code).toBe(0);
    });

    it('prints the count line alone, with 0 red, and exits 1 when the command stays green', () => {
      expect(byGreen.reply.lines).toEqual([`0 red of 1 run ${made}`]);
      expect(byGreen.reply.code).toBe(1);
    });

    it('reads exit 3 as green, as the named form does', () => {
      expect(bySkipping.reply.lines).toEqual([`0 red of 1 run ${made}`]);
      expect(bySkipping.reply.code).toBe(1);
    });

    it('names a command that is red in the copy without the break, does not count it, and exits 1', () => {
      expect(byAlreadyRed.reply.lines).toEqual(['red without the break: test -f src/nothing.ts', `0 red of 1 run, 1 red without the break ${made}`]);
      expect(byAlreadyRed.reply.code).toBe(1);
    });

    it('runs the command in the copy: its own bin first on PATH, and GATE_ROOT naming it', () => {
      expect(byPlace.reply.lines.at(-1)).toBe(`1 red of 1 run ${made}`);
      expect(byPlace.written).toBe(false);
    });

    it('makes its break, and writes no file of the tree, records nothing and leaves no copy behind', () => {
      expect(byRed.reply.code).toBe(0);
      expect(byRed.written).toBe(false);
      expect(byRed.cache).toEqual([]);
      expect(byRed.status).toEqual([]);
      expect(byRed.record).toBe('');
      expect(byRed.left).toEqual([]);
    });
  });

  describe('given --uncommitted and --by together', () => {
    it('runs the command in a copy of the working files', () => {
      expect(both.reply.lines).toEqual(['red: grep -q "n + n" src/double.ts · exit 1', `1 red of 1 run ${madeOfWorking}`]);
      expect(both.reply.code).toBe(0);
    });

    it('makes its break, and writes no file of the tree, records nothing and leaves no copy behind', () => {
      expect(both.reply.code).toBe(0);
      expect(both.written).toBe(false);
      expect(both.status).toEqual([' M src/double.ts']);
      expect(both.record).toBe('');
      expect(both.left).toEqual([]);
    });
  });

  describe('when it cannot make the break', () => {
    it('exits 2 when the text is not in the committed file exactly once, though an uncommitted edit holds it', () => {
      expect(absent.reply.code).toBe(2);
      expect(absent.reply.lines.join('\n')).toContain('n * 7');
      expect(absent.status).toEqual([' M src/double.ts']);
      expect(absent.written).toBe(false);
      expect(absent.left).toEqual([]);
    });

    it('exits 2 when the replacement is the text itself: nothing would be broken', () => {
      expect(unchanged.reply.code).toBe(2);
      expect(unchanged.reply.lines.join('\n')).toContain('differ from its replacement');
    });

    it('exits 2 at a word it does not know', () => {
      expect(unknownWord.reply.code).toBe(2);
      expect(unknownWord.reply.lines.join('\n')).toContain('--beside means nothing');
    });

    it('names --uncommitted and --by in its usage line', () => {
      expect(unknownWord.reply.lines.join('\n')).toContain("bite [--uncommitted] --in <file> --replace '<text>' '<its replacement>' [--by '<command>' | -- <test files or folders, a .scn file played by threshold run>]");
    });

    it('exits 2 when --by is given together with test files after --, and leaves no copy behind', () => {
      expect(byWithFiles.reply.code).toBe(2);
      expect(byWithFiles.reply.lines.join('\n')).toContain('--by runs its command in place of the tests');
      expect(byWithFiles.left).toEqual([]);
    });

    it('exits 2 when --by has no command', () => {
      expect(byNoCommand.reply.code).toBe(2);
      expect(byNoCommand.reply.lines.join('\n')).toContain('--by needs a command');
    });

    it('exits 2 and says why when --uncommitted is given where git lists no working files', () => {
      expect(noRepository.code).toBe(2);
      expect(noRepository.lines.join('\n')).toContain('has no working files to copy');
    });

    it('exits 2 and says why when the tree has no commit to copy', () => {
      expect(uncommittedTree.code).toBe(2);
      expect(uncommittedTree.lines.join('\n')).toContain('has no committed tree to copy');
    });

    it('exits 2 and writes nothing when the file is outside the tree', () => {
      expect(outside.reply.code).toBe(2);
      expect(outside.reply.lines.join('\n')).toContain('outside.ts');
      expect(readFileSync(outsideFile, 'utf8')).toBe(edited['src/double.ts']);
    });

    it('exits 2, not 1, when it fails for a reason of its own: here the file is a folder', () => {
      expect(directory.reply.code).toBe(2);
      expect(directory.reply.lines).toHaveLength(1);
    });
  });
});

describe('bite, given --breaks and no test name', () => {
  let mixed = blank;
  let narrowed = blank;
  let byCommand = blank;
  let working = blank;
  let late = blank;
  let nowhere = blank;
  let notJson = blank;
  let notList = blank;
  let empty = blank;
  let malformed = blank;
  let faulty = blank;
  let withIn = blank;
  let withReplace = blank;
  let withName = blank;
  let noFile = blank;
  let killedFirst = blank;
  let killedThird = blank;
  let namingOne = blank;
  let namingBy = blank;
  let filtered = blank;
  let unmatched = blank;
  let filterWithBy: Reply = blank.reply;
  let unmatchedNotes = '';

  beforeAll(async () => {
    unmatchedNotes = join(emptyFolder(), 'notes');
    [mixed, narrowed, byCommand, working, late, killedFirst, killedThird] = await Promise.all([
      bite(['--breaks', breaksFile([triple, third, swap]), '--never-red'], { committed: alwaysRed }),
      bite(['--breaks', breaksFile([{ ...triple, in: 'double.ts' }]), '--', 'src/twice'], { from: 'src' }),
      bite(['--breaks', breaksFile([triple, third]), '--by', says]),
      bite(['--uncommitted', '--breaks', breaksFile([{ ...triple, replace: 'n + n' }, { ...triple, replace: 'n + n', with: 'n + * n' }])], { uncommitted: summed }),
      bite(['--breaks', breaksFile([triple]), '--', 'src/late'], { committed: lateError }),
      bite(['--breaks', breaksFile([triple, third]), '--by', killedIn(1)]),
      bite(['--breaks', breaksFile([triple, third]), '--by', killedIn(3)]),
    ]);
    [filtered, unmatched, nowhere, notJson, notList, empty, malformed, faulty, withIn, withReplace, withName, noFile, namingOne, namingBy, filterWithBy] = await Promise.all([
      bite(['--breaks', breaksFile([triple, swap]), '--never-red', '--', 'src/named', 'src/double', 'src/always', ...byName], { committed: { ...named, ...alwaysRed } }),
      bite(['--uncommitted', '--breaks', breaksFile([{ ...triple, replace: 'n + n' }]), ...noName], { uncommitted: { ...summed, ...noting(unmatchedNotes) } }),
      bite(['--breaks', breaksFile([triple]), '--', 'src/nothing']),
      bite(['--breaks', breaksFile('[{ "in": ')]),
      bite(['--breaks', breaksFile(triple)]),
      bite(['--breaks', breaksFile([])]),
      bite(['--breaks', breaksFile([triple, { in: 'src/double.ts', replace: 'n * 2' }])]),
      bite(['--breaks', breaksFile([triple, { ...triple, replace: 'n * 9' }, { ...triple, replace: 'n' }, { ...triple, in: 'src/nothing.ts' }, { ...triple, with: 'n * 2' }, { ...triple, in: 'src' }])], {
        committed: alwaysRed,
      }),
      bite(['--breaks', breaksFile([triple]), '--in', 'src/double.ts']),
      bite(['--breaks', breaksFile([triple]), '--replace', 'n * 2', 'n * 3']),
      bite(['doubles a number', '--breaks', breaksFile([triple])]),
      bite(['--breaks']),
      bite([...tripled, '--never-red']),
      bite(['--breaks', breaksFile([triple]), '--never-red', '--by', says]),
      refused(['--breaks', breaksFile([triple]), '--by', says, ...byName]),
    ]);
  }, 300_000);

  afterAll(removeFolders);

  describe('with a list of three breaks, the last of which no test catches', () => {
    it('names what is red without a break once, before the first break, and counts it for no break', () => {
      expect(mixed.reply.lines[1]).toBe('red without the break: src/always.spec.ts > is red with no break');
      expect(mixed.reply.lines.filter((line) => line.includes('always'))).toHaveLength(1);
    });

    it('prints, for a break that tests catch, its line, one red line for each test it turned red, and its count', () => {
      const first = between(mixed.reply.lines, 'break 1: ', 'break 2: ');
      expect(first[0]).toBe(madeTriple);
      expect(first.slice(1, -1).sort()).toEqual(['red: src/double.spec.ts > double > doubles a number · expected 12 to be 8', 'red: src/twice.spec.ts > doubles twice · expected 9 to be 4']);
      expect(first.at(-1)).toBe('2 red of 7 run');
    });

    it('makes each break alone, the file of the break before put back, and cuts each text to its first line', () => {
      expect(between(mixed.reply.lines, 'break 2: ', 'break 3: ')).toEqual([madeThird, 'red: src/halve.spec.ts > halves through the package · expected 1.3333333333333333 to be 2', '1 red of 7 run']);
    });

    it('prints, for a break that no test catches, its line and a count of 0 red', () => {
      expect(between(mixed.reply.lines, 'break 3: ', 'never red: ')).toEqual(['break 3: src/double.ts · n * 2 → 2 * n', '0 red of 7 run']);
    });

    it('names, after the last break, each test that ran and that no break turned red', () => {
      expect(between(mixed.reply.lines, 'never red: ', '3 breaks · 2 turned').sort()).toEqual([
        'never red: src/double.spec.ts > cannot fail when double is broken',
        'never red: src/double.spec.ts > double > keeps zero at zero',
        'never red: src/place.spec.ts > runs as the copy',
      ]);
    });

    it('ends with how many breaks there were, how many turned something red, and how many tests were never red', () => {
      expect(mixed.reply.lines.at(-1)).toBe(`3 breaks · 2 turned something red · 3 tests never red ${made}`);
    });

    it('exits 1: one break turned nothing red', () => {
      expect(mixed.reply.code).toBe(1);
    });

    it('writes no file of the tree, records nothing and leaves no copy behind', () => {
      expect(mixed.reply.lines.at(-1)).toContain('3 breaks');
      expect(mixed.written).toBe(false);
      expect(mixed.cache).toEqual([]);
      expect(mixed.status).toEqual([]);
      expect(mixed.record).toBe('');
      expect(mixed.left).toEqual([]);
    });
  });

  describe('with test files after --, called from a folder below the root', () => {
    it("reads each break's file from the current directory, and runs only those tests for every break", () => {
      expect(narrowed.reply.lines).toEqual([
        '1 breaks · each runs src/twice',
        'break 1: double.ts · n * 2 → n * 3',
        'red: src/twice.spec.ts > doubles twice · expected 9 to be 4',
        '1 red of 1 run',
        `1 breaks · 1 turned something red · 0 tests never red ${made}`,
      ]);
    });

    it('exits 0: every break turned something red', () => {
      expect(narrowed.reply.code).toBe(0);
    });

    it('exits 2 when they hold no test, as the one-break form does', () => {
      expect(nowhere.reply.code).toBe(2);
      expect(nowhere.reply.lines.join('\n')).toContain('no test ran for src/nothing');
      expect(nowhere.reply.lines.slice(0, -1)).toEqual(['1 breaks · each runs src/nothing']);
    });
  });

  describe('before its first run, and as each break ends', () => {
    it('writes one line first: how many breaks there are, and what each runs — the test files or folders, the command, or every test', () => {
      expect([mixed.reply.lines[0], narrowed.reply.lines[0], byCommand.reply.lines[0]]).toEqual(['3 breaks · each runs every test', '1 breaks · each runs src/twice', `2 breaks · each runs ${says}`]);
    });

    it('has written that line, and no other, when it is killed in its first run', () => {
      expect(killedFirst.reply.lines).toEqual([`2 breaks · each runs ${killedIn(1)}`]);
    });

    it("has written the first break's line, red lines and count when it is killed in the second break's run", () => {
      expect(killedThird.reply.lines).toEqual([`2 breaks · each runs ${killedIn(3)}`, madeTriple, `red: ${killedIn(3)} · exit 1`, '1 red of 1 run']);
    });
  });

  describe('without --never-red', () => {
    it('prints no never red line, and keeps their count in its last line', () => {
      expect(working.reply.lines.filter((line) => line.startsWith('never red'))).toEqual([]);
      expect(working.reply.lines.at(-1)).toContain('· 4 tests never red ·');
    });

    it('exits 2 when --never-red is given without --breaks, or with --by: there is no test to name', () => {
      expect([namingOne.reply.code, namingBy.reply.code]).toEqual([2, 2]);
      expect(namingOne.reply.lines.join('\n')).toContain('--never-red goes with --breaks');
      expect(namingBy.reply.lines.join('\n')).toContain('--never-red goes with --breaks');
      expect([namingOne.left, namingBy.left]).toEqual([[], []]);
    });
  });

  describe('given --by', () => {
    it('runs the command for every break, prints its red line as the one-break form does, and no never red line', () => {
      expect(byCommand.reply.lines).toEqual([`2 breaks · each runs ${says}`, madeTriple, `red: ${says} · exit 1`, '1 red of 1 run', madeThird, '0 red of 1 run', `2 breaks · 1 turned something red ${made}`]);
    });

    it('exits 1 when the command stays green under one of the breaks', () => {
      expect(byCommand.reply.code).toBe(1);
    });
  });

  describe('given --uncommitted', () => {
    it('makes its one copy from the working files, and says so in its last line', () => {
      expect(working.reply.lines[1]).toBe('break 1: src/double.ts · n + n → n * 3');
      expect(working.reply.lines.at(-1)).toBe(`2 breaks · 2 turned something red · 4 tests never red ${madeOfWorking}`);
      expect(working.reply.code).toBe(0);
      expect(working.status).toEqual([' M src/double.ts']);
      expect(working.written).toBe(false);
      expect(working.left).toEqual([]);
    });
  });

  describe('given -t and a part of a test name', () => {
    it('names the filter in its first line, after what each break runs, and takes -t after the test files that follow -- as no file of theirs', () => {
      expect([filtered.reply.lines[0], unmatched.reply.lines[0]]).toEqual(["2 breaks · each runs src/named src/double src/always -t '[by name]'", "1 breaks · each runs every test -t 'no such test name'"]);
    });

    it('runs only the tests whose name holds that text as it is written when it runs with no break: a test that is red there and that the filter leaves out is not named', () => {
      expect(filtered.reply.lines[1]).toBe(madeTriple);
      expect(filtered.reply.lines.filter((line) => line.startsWith('red without the break'))).toEqual([]);
    });

    it('prints under each break a red line for the tests the filter takes in and for no other, and counts only those as run', () => {
      expect(between(filtered.reply.lines, 'break 1: ', 'break 2: ')).toEqual([madeTriple, 'red: src/named.spec.ts > doubles five [by name] · expected 15 to be 10', '1 red of 2 run']);
      expect(between(filtered.reply.lines, 'break 2: ', 'never red: ')).toEqual(['break 2: src/double.ts · n * 2 → 2 * n', '0 red of 2 run']);
    });

    it('names and counts as never red only the tests the filter takes in', () => {
      expect(filtered.reply.lines.slice(-2)).toEqual(['never red: src/named.spec.ts > keeps nought [by name]', `2 breaks · 1 turned something red · 1 tests never red ${made}`]);
      expect(filtered.reply.code).toBe(1);
    });

    it('exits 1 with one line under its first, which says that no test matched, when the text is in the name of no test: here in a copy of the working files', () => {
      expect(unmatched.reply.lines).toHaveLength(2);
      expect(unmatched.reply.lines[1]).toContain("no test matched 'no such test name'");
      expect(unmatched.reply.code).toBe(1);
    });

    it('makes no break when no test matched: its one run finds the file as it stands, and it leaves no copy behind', () => {
      expect(readFileSync(unmatchedNotes, 'utf8')).toBe(summed['src/double.ts']);
      expect(unmatched.written).toBe(false);
      expect(unmatched.record).toBe('');
      expect(unmatched.left).toEqual([]);
    });

    it('exits 2 with one line when -t is given beside --by, which names a command of its own', () => {
      expect(filterWithBy.code).toBe(2);
      expect(filterWithBy.lines).toHaveLength(1);
      expect(filterWithBy.lines[0]).toContain('-t goes with the tests');
    });
  });

  describe('with a break that keeps test files from loading', () => {
    it('names each file as one that did not load, as the one-break form does, and counts it apart from the tests', () => {
      const second = between(working.reply.lines, 'break 2: ', '2 breaks · 2 turned');
      expect(second[0]).toBe('break 2: src/double.ts · n + n → n + * n');
      expect(second.slice(1, -1).map((line) => line.split(': ').slice(0, 2).join(': ')).sort()).toEqual(['did not load: src/double.spec.ts', 'did not load: src/twice.spec.ts']);
      expect(second.at(-1)).toBe('0 red of 2 run, 2 did not load');
    });
  });

  describe('with a break whose only effect is an error after its test has passed', () => {
    it('counts the break as one that turned something red, and says how Vitest exited', () => {
      expect(late.reply.lines).toEqual([
        '1 breaks · each runs src/late',
        madeTriple,
        'the run ended in an error: Vitest exited 1, and its report names no red test',
        '0 red of 1 run',
        `1 breaks · 1 turned something red · 1 tests never red ${made}`,
      ]);
      expect(late.reply.code).toBe(0);
    });
  });

  describe('when it cannot make every break', () => {
    it('exits 2 when the file is not JSON', () => {
      expect(notJson.reply.code).toBe(2);
      expect(notJson.reply.lines.join('\n')).toContain('must hold a JSON list of');
    });

    it('exits 2 when the JSON is not a list, or is a list of no break', () => {
      expect([notList.reply.code, empty.reply.code]).toEqual([2, 2]);
      expect(notList.reply.lines.join('\n')).toContain('must hold a JSON list of');
      expect(empty.reply.lines.join('\n')).toContain('must hold a JSON list of');
    });

    it('exits 2, naming the break by its number, when one of the list is not a break', () => {
      expect(malformed.reply.code).toBe(2);
      expect(malformed.reply.lines.join('\n')).toContain('must hold a JSON list of');
      expect(malformed.reply.lines.join('\n')).toContain('break 2 ');
      expect(malformed.reply.lines.join('\n')).not.toContain('break 1 ');
    });

    it("exits 2 before any test runs, naming each fault by its break's number, when a text is not in its file exactly once or its file cannot be read", () => {
      const said = faulty.reply.lines.join('\n');
      expect(faulty.reply.code).toBe(2);
      expect(said).toContain('break 2: "n * 9" must be in src/double.ts, as committed, exactly once');
      expect(said).toContain('break 3: "n" must be in src/double.ts, as committed, exactly once');
      expect(said).toContain('break 4: no file src/nothing.ts');
      expect(said).toContain('break 5: "n * 2" must be in src/double.ts, as committed, exactly once and differ from its replacement');
      expect(said).toContain('break 6: EISDIR');
      expect(said).not.toContain('break 1: ');
      expect(said).not.toContain('red without the break');
      expect(faulty.reply.lines).toHaveLength(1);
      expect(faulty.left).toEqual([]);
    });

    it('exits 2 when --breaks is given together with --in, with --replace or with a test name', () => {
      expect([withIn.reply.code, withReplace.reply.code, withName.reply.code]).toEqual([2, 2, 2]);
      expect(withIn.reply.lines.join('\n')).toContain('neither --in nor --replace goes with --breaks');
      expect(withReplace.reply.lines.join('\n')).toContain('neither --in nor --replace goes with --breaks');
      expect(withName.reply.lines.join('\n')).toContain('--breaks takes no test name');
    });

    it('exits 2 when --breaks has no file', () => {
      expect(noFile.reply.code).toBe(2);
      expect(noFile.reply.lines.join('\n')).toContain('--breaks needs a file');
    });

    it('names --breaks in its usage line', () => {
      expect(noFile.reply.lines.join('\n')).toContain('--breaks <file>');
    });

    it('names --never-red in its usage line', () => {
      expect(noFile.reply.lines.join('\n')).toContain('[--never-red]');
    });
  });
});

describe('bite, given no test name, when a run in its copy leaves a process behind', () => {
  let byBreaks = blank;
  let byTests = blank;
  let byBreaksOfTests = blank;
  let byDeaf = blank;
  let notes = '';

  beforeAll(async () => {
    notes = join(emptyFolder(), 'notes');
    [byBreaks, byTests, byBreaksOfTests, byDeaf] = await Promise.all([
      bite(['--breaks', breaksFile([triple, third]), '--by', leaving]),
      bite([...tripled, '--', 'src/stray', 'src/twice'], { committed: leavingSpec }),
      bite(['--breaks', breaksFile([triple]), '--', 'src/stray', 'src/twice'], { committed: leavingSpec }),
      bite([...tripled, '--by', leavingDeaf(notes)]),
    ]);
  }, 300_000);

  afterAll(removeFolders);

  describe('with --breaks and a command that leaves one in every run', () => {
    it('stops it before the next run starts — the run with no break as well — and names it under the run that left it, its command line cut to 80 characters', () => {
      const was = `stopped: pid N · ${stray.slice(0, 80)}`;
      expect(unnumbered(byBreaks.reply)).toEqual([
        `2 breaks · each runs ${leaving}`,
        was,
        madeTriple,
        was,
        `red: ${leaving} · exit 1`,
        '1 red of 1 run',
        madeThird,
        was,
        '0 red of 1 run',
        `2 breaks · 1 turned something red ${made}`,
      ]);
    });

    it('leaves none of them alive, though each was detached and in a session of its own, and leaves no copy behind', () => {
      expect(stopped(byBreaks.reply)).toHaveLength(3);
      expect(stopped(byBreaks.reply).filter(alive)).toEqual([]);
      expect(byBreaks.left).toEqual([]);
    });
  });

  describe('with one break and a test that leaves two', () => {
    it('stops the one whose working directory is the copy and the one whose command line names it, and prints the red line and the count as before', () => {
      const commands = stopped(byTests.reply).map(({ command }) => command).sort();
      expect(commands[0]).toBe('sleep 300');
      expect(commands[1]).toMatch(/^tail -f \/.*bite-/);
      expect(commands).toHaveLength(2);
      expect(byTests.reply.lines.slice(2)).toEqual(['red: src/twice.spec.ts > doubles twice · expected 9 to be 4', `1 red of 2 run ${made}`]);
      expect(byTests.reply.code).toBe(0);
    });

    it('leaves neither alive, and no copy behind', () => {
      expect(stopped(byTests.reply)).toHaveLength(2);
      expect(stopped(byTests.reply).filter(alive)).toEqual([]);
      expect(byTests.left).toEqual([]);
    });
  });

  describe('with --breaks and a test that leaves two', () => {
    it('stops both after the run with no break and after the run of the break, and names each pair under its run', () => {
      expect(byBreaksOfTests.reply.lines.map((line) => (line.startsWith('stopped: pid ') ? 'stopped' : line))).toEqual([
        '1 breaks · each runs src/stray src/twice',
        'stopped',
        'stopped',
        madeTriple,
        'stopped',
        'stopped',
        'red: src/twice.spec.ts > doubles twice · expected 9 to be 4',
        '1 red of 2 run',
        `1 breaks · 1 turned something red · 1 tests never red ${made}`,
      ]);
      expect(stopped(byBreaksOfTests.reply).filter(alive)).toEqual([]);
      expect(byBreaksOfTests.left).toEqual([]);
    });
  });

  describe('with one break and a command that leaves one that stays at SIGTERM', () => {
    it('names one for the run with the break and one for the run without, then what is red without the break, as before', () => {
      const was = `stopped: pid N · ${`${process.execPath} -e ${deaf(notes)}`.slice(0, 80)}`;
      expect(unnumbered(byDeaf.reply)).toEqual([was, was, `red without the break: ${leavingDeaf(notes)}`, `0 red of 1 run, 1 red without the break ${made}`]);
      expect(byDeaf.reply.code).toBe(1);
    });

    it('sends each SIGTERM first, and then stops it all the same', () => {
      expect(readFileSync(notes, 'utf8')).toBe('up\nterm\nup\nterm\n');
      expect(stopped(byDeaf.reply)).toHaveLength(2);
      expect(stopped(byDeaf.reply).filter(alive)).toEqual([]);
      expect(byDeaf.left).toEqual([]);
    });
  });
});
