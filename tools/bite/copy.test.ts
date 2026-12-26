import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, committedTree, emptyFolder, git, removeFolders, scratchTree, type Reply } from '../gate/scratch';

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
 * the path from the tree to a file in `under` leads from the copy to that same file.
 */
async function bite(
  args: string[],
  tree: { committed?: Record<string, string>; uncommitted?: Record<string, string | null>; under?: string } = {},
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
  const reply = await call('bite', args, { root, env: { BITES_FILE: bites, TMPDIR: temporary } });
  return {
    reply,
    left: readdirSync(temporary).filter((name) => !name.startsWith('tsx-')),
    record: readFileSync(bites, 'utf8'),
    status: git(root, 'status', '--porcelain'),
    written: statSync(source).mtimeMs !== before,
    cache: readdirSync(join(root, 'node_modules/.vite')),
  };
}

describe('bite, given no test name', () => {
  const blank: Bite = { reply: { code: null, lines: [] }, left: ['not run'], record: 'not run', status: ['not run'], written: true, cache: ['not run'] };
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
  let outsideFile = '';
  let uncommittedTree: Reply = blank.reply;
  let noRepository: Reply = blank.reply;

  beforeAll(async () => {
    const under = emptyFolder();
    outsideFile = join(under, 'outside.ts');
    writeFileSync(outsideFile, edited['src/double.ts']);
    [uncommittedTree, unknownWord, caught, missed, narrowed, nowhere, absent, packaged, redBefore, unloaded, outside, directory, unchanged] = await Promise.all([
      call('bite', tripled, { root: scratchTree(), env: { TMPDIR: emptyFolder() } }),
      bite(['--with', 'true', ...tripled]),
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
    [noRepository, asItStands, byRed, byGreen, bySkipping, byAlreadyRed, byPlace, byWithFiles, byNoCommand, both] = await Promise.all([
      call('bite', ['--uncommitted', ...tripled], { root: scratchTree(), env: { TMPDIR: emptyFolder() } }),
      bite(['--uncommitted', ...summedTripled], { committed: ignoring, uncommitted: standing }),
      bite([...tripled, '--by', `${says} || exit 7`]),
      bite([...tripled, '--by', 'test -f src/double.ts']),
      bite([...tripled, '--by', `${says} || exit 3`]),
      bite([...tripled, '--by', 'test -f src/nothing.ts']),
      bite([...tripled, '--by', `test "$GATE_ROOT" = "$(pwd -P)" && test "\${PATH%%:*}" = "$GATE_ROOT/bin" && ${says}`]),
      bite([...tripled, '--by', 'true', '--', 'src/twice']),
      bite([...tripled, '--by']),
      bite(['--uncommitted', ...summedTripled, '--by', 'grep -q "n + n" src/double.ts'], { uncommitted: summed }),
    ]);
  }, 300_000);

  afterAll(removeFolders);

  describe('with a break that tests catch', () => {
    it('prints one red line for each test the break turned red, and none for a test that stayed green', () => {
      expect(caught.reply.lines).toContain('red: src/double.spec.ts > double > doubles a number');
      expect(caught.reply.lines).toContain('red: src/twice.spec.ts > doubles twice');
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
      expect(packaged.reply.lines).toContain('red: src/halve.spec.ts > halves through the package');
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
      expect(narrowed.reply.lines).toEqual(['red: src/twice.spec.ts > doubles twice', `1 red of 1 run ${made}`]);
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
      expect(asItStands.reply.lines).toContain('red: src/double.spec.ts > double > doubles a number');
      expect(asItStands.reply.code).toBe(0);
    });

    it('runs a test that was written into a committed test file and not committed, and names it when the break turns it red', () => {
      expect(asItStands.reply.lines).toContain('red: src/halve.spec.ts > halves a double');
    });

    it('copies an untracked file: a test that is not committed is run, and named when the break turns it red', () => {
      expect(asItStands.reply.lines).toContain('red: src/fresh.spec.ts > doubles three');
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
      expect(unknownWord.reply.lines.join('\n')).toContain('--with means nothing');
    });

    it('names --uncommitted and --by in its usage line', () => {
      expect(unknownWord.reply.lines.join('\n')).toContain("bite [--uncommitted] --in <file> --replace '<text>' '<its replacement>' [--by '<command>' | -- <test files or folders>]");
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
