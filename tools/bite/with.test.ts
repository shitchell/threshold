import { chmodSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { biteCall, committedTree, emptyFolder, git, removeFolders, type Reply } from '../gate/scratch';

const spec = (body: string): string => `import { expect, it } from 'vitest';\n${body}\n`;

/**
 * What each tree here commits as its text client. Asked to `run` scenario files, it prints what the runner prints: a
 * `FAIL` line for each file that holds `nobody`, then the summary, and it exits 1 when a file failed. It reads each
 * file where it is run, and a file that is not there ends it with 2: what it found is in the tree it ran in.
 */
const runner = `#!/bin/sh
shift
failed=0
for file in "$@"; do
  test -f "$file" || { echo "there is no file or folder $file" >&2; exit 2; }
  if grep -q nobody "$file"; then failed=$((failed + 1)); echo "FAIL $(basename "$file"):1 a line that nobody printed"; fi
done
echo "$# files · $(($# - failed)) passed · $failed failed · 0 skipped"
test "$failed" -eq 0
`;

/** Files of the caller's own: three tests of the tree's `double`, one of them red; a file that does not load; a test through a folder; and one that passes and leaves a rejection nobody handles, so that Vitest exits 1 with no test red. */
const probe = spec("import { double } from './double';\nit('says double of 4 is 12', () => expect(double(4)).toBe(12));\nit('doubles one', () => expect(double(1)).toBe(2));\nit('keeps zero', () => expect(double(0)).toBe(0));");
const unloading = spec("import { nothing } from './no-such-file';\nit('never loads', () => expect(nothing).toBe(1));");
const own = spec("import { triple } from '../own/triple';\nit('triples through a folder of the caller', () => expect(triple(2)).toBe(6));");
const late = spec("it('passes, and leaves a rejection', () => {\n  void Promise.reject(new Error('nobody handles this'));\n});");
/** What the caller holds in the tree and has not committed: a test, the folder it imports from, and a red test that no call names. */
const inTree = {
  'src/own.spec.ts': own,
  'own/triple.ts': 'export const triple = (n: number): number => n * 3;\n',
  'src/unnamed.spec.ts': spec("it('is not put into the copy', () => expect(1).toBe(2));"),
};

interface Probe {
  reply: Reply;
  /** What `git status --porcelain` printed in the tree before the call, and after it. */
  before: string[];
  after: string[];
  /** What the call left in its temporary folder, tsx's own cache aside. */
  left: string[];
  root: string;
}

/**
 * One real `bite` in a committed tree of its own, whose text client is `runner`. `uncommitted` is written into the tree
 * after the commit. Given `from`, the call is made in that folder of the tree and not at its root.
 */
async function bite(args: string[], how: { uncommitted?: Record<string, string>; from?: string } = {}): Promise<Probe> {
  const root = committedTree({ 'package.json': '{ "private": true, "type": "module" }\n', 'bin/threshold': runner });
  chmodSync(join(root, 'bin/threshold'), 0o755);
  git(root, 'commit', '-q', '-am', 'the runner can be run');
  for (const [path, text] of Object.entries(how.uncommitted ?? {})) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const temporary = emptyFolder();
  const before = git(root, 'status', '--porcelain');
  const reply = await biteCall(args, { root: join(root, how.from ?? ''), env: { GATE_ROOT: root, TMPDIR: temporary } });
  return { reply, before, after: git(root, 'status', '--porcelain'), left: readdirSync(temporary).filter((name) => !name.startsWith('tsx-')), root };
}

const blank: Probe = { reply: { code: null, lines: [] }, before: ['not run'], after: ['nor after'], left: ['not run'], root: '' };

describe('bite --with: test files run in a copy of the committed tree that holds files of the caller', () => {
  let fromOutside = blank;
  let fromTree = blank;
  let scenes = blank;
  let mixed = blank;
  let lateError = blank;
  let absent = blank;
  let nowhere = blank;
  let escaping = blank;
  let noTestFiles = blank;
  let beside = blank;
  let noTest = blank;

  beforeAll(async () => {
    const outside = emptyFolder();
    for (const [path, text] of Object.entries({ 'probe.spec.ts': probe, 'unloading.spec.ts': unloading, 'late.spec.ts': late, 'scenes/probe.scn': 'a line that nobody printed\n', 'scenes/fine.scn': 'a line\n' })) {
      mkdirSync(dirname(join(outside, path)), { recursive: true });
      writeFileSync(join(outside, path), text);
    }
    const lands = `${outside}/probe.spec.ts=src/probe.spec.ts`;
    [fromOutside, fromTree, scenes, mixed, lateError, absent, nowhere, escaping, noTestFiles, beside, noTest] = await Promise.all([
      bite(['--with', lands, `${outside}/unloading.spec.ts=src/unloading.spec.ts`, '--', 'src/probe.spec.ts', 'src/unloading.spec.ts']),
      bite(['--with', 'own.spec.ts', '../own', '--', 'src'], { uncommitted: inTree, from: 'src' }),
      bite(['--with', `${outside}/scenes=tests/scenarios`, '--', 'tests/scenarios/probe.scn', 'tests/scenarios/fine.scn']),
      bite(['--with', `${outside}/scenes/fine.scn=tests/scenarios/fine.scn`, '--', 'tests/scenarios/fine.scn', 'src/double.spec.ts']),
      bite(['--with', `${outside}/late.spec.ts=src/late.spec.ts`, '--', 'src/late.spec.ts']),
      bite(['--with', 'no/such/path', '--', 'src/double.spec.ts']),
      bite(['--with', `${outside}/probe.spec.ts`, '--', 'src/probe.spec.ts']),
      bite(['--with', `${outside}/probe.spec.ts=../probe.spec.ts`, '--', 'src/double.spec.ts']),
      bite(['--with', 'src/own.spec.ts'], { uncommitted: inTree }),
      bite(['--with', 'src/own.spec.ts', '--uncommitted', '--', 'src'], { uncommitted: inTree }),
      bite(['--with', lands, '--', 'src/nothing']),
    ]);
  }, 300_000);

  afterAll(removeFolders);

  describe('with a file from outside the tree, and where it lands after =', () => {
    it('runs the test files in the copy, the file at the path it was given: each red test is named with what it said', () => {
      expect(fromOutside.reply.lines).toContain('red: src/probe.spec.ts > says double of 4 is 12 · expected 8 to be 12');
      expect(fromOutside.reply.lines.filter((line) => line.startsWith('red: '))).toHaveLength(1);
    });

    it('names a test file that did not load, and counts it apart from the tests', () => {
      expect(fromOutside.reply.lines.filter((line) => line.startsWith('did not load: src/unloading.spec.ts: '))).toHaveLength(1);
      expect(fromOutside.reply.lines.at(-1)).toContain('1 red of 3 run, 1 did not load');
    });

    it('ends with the verdict line: how many are red of how many ran, and where each file landed in the copy', () => {
      expect(fromOutside.reply.lines.at(-1)).toBe('1 red of 3 run, 1 did not load · in a copy with src/probe.spec.ts src/unloading.spec.ts · nothing recorded');
    });

    it('exits 1 when something is red', () => {
      expect(fromOutside.reply.code).toBe(1);
    });

    it('makes its run, and writes nothing in the tree — git status --porcelain prints the same before and after — and leaves no copy behind', () => {
      expect(fromOutside.reply.code).toBe(1);
      expect(fromOutside.before).toEqual([]);
      expect(fromOutside.after).toEqual([]);
      expect(existsSync(join(fromOutside.root, 'src/probe.spec.ts'))).toBe(false);
      expect(fromOutside.left).toEqual([]);
    });
  });

  describe('with a file and a folder of the tree that are not committed, called from a folder below the root', () => {
    it('puts each at the path it has in the tree, and runs the committed tree beside them: a file that is not committed and not named is not run', () => {
      expect(fromTree.reply.lines.at(-1)).toBe('0 red of 4 run · in a copy with src/own.spec.ts own · nothing recorded');
      expect(fromTree.reply.lines.join('\n')).not.toContain('unnamed');
    });

    it('exits 0 when nothing is red', () => {
      expect(fromTree.reply.code).toBe(0);
    });

    it('makes its run, and writes nothing in the tree: what was not committed before is what is not committed after', () => {
      expect(fromTree.reply.code).toBe(0);
      expect(fromTree.before).toEqual(['?? own/', '?? src/own.spec.ts', '?? src/unnamed.spec.ts']);
      expect(fromTree.after).toEqual(fromTree.before);
      expect(fromTree.left).toEqual([]);
    });
  });

  describe('with .scn files among the test files', () => {
    it("has the copy's own runner play them, as C3 does: a file that fails is red by the line the runner gave it", () => {
      expect(scenes.reply.lines).toContain('red: FAIL probe.scn:1 a line that nobody printed');
      expect(scenes.reply.lines.at(-1)).toBe('1 red of 2 run · in a copy with tests/scenarios · nothing recorded');
      expect(scenes.reply.code).toBe(1);
    });

    it('runs no test of Vitest where every test file is a .scn, and counts each scenario file beside the tests where both are named', () => {
      expect(mixed.reply.lines.at(-1)).toBe('0 red of 4 run · in a copy with tests/scenarios/fine.scn · nothing recorded');
      expect(mixed.reply.code).toBe(0);
    });

    it('makes its run, and writes nothing in the tree and leaves no copy behind', () => {
      expect(scenes.reply.code).toBe(1);
      expect([scenes.before, scenes.after, scenes.left]).toEqual([[], [], []]);
      expect(existsSync(join(scenes.root, 'tests/scenarios'))).toBe(false);
    });
  });

  describe('with a run that ends in an error and names no red test', () => {
    it('is red: one line says how Vitest exited, and the call exits 1', () => {
      expect(lateError.reply.lines.filter((line) => line.startsWith('red: the run ended in an error: Vitest exited 1'))).toHaveLength(1);
      expect(lateError.reply.lines.at(-1)).toContain('1 red of 1 run');
      expect(lateError.reply.code).toBe(1);
    });
  });

  describe('when it cannot make the run', () => {
    it('prints the usage line and exits 2 at a path that does not exist', () => {
      expect(absent.reply.lines.join('\n')).toContain('no file or folder no/such/path');
      expect(absent.reply.lines.join('\n')).toContain('usage: bite ');
      expect(absent.reply.code).toBe(2);
      expect(absent.left).toEqual([]);
    });

    it('names the form in its usage line', () => {
      expect(absent.reply.lines.join('\n')).toContain('bite --with <path>[=<path in the tree>]… -- <test files>');
    });

    it('exits 2 at a path outside the tree that does not say where it lands, and says how to', () => {
      expect(nowhere.reply.lines.join('\n')).toContain('probe.spec.ts=<path in the tree>');
      expect(nowhere.reply.code).toBe(2);
    });

    it('exits 2 where the place to land is not in the tree', () => {
      expect(escaping.reply.lines.join('\n')).toContain('../probe.spec.ts is no path in the tree');
      expect(escaping.reply.code).toBe(2);
    });

    it('exits 2 with no test files after --', () => {
      expect(noTestFiles.reply.lines.join('\n')).toContain('after -- the test files');
      expect(noTestFiles.reply.code).toBe(2);
    });

    it('exits 2 at any other word of bite beside --with', () => {
      expect(beside.reply.lines.join('\n')).toContain('--uncommitted means nothing');
      expect(beside.reply.code).toBe(2);
    });

    it('exits 2 when the test files hold no test, and leaves no copy behind', () => {
      expect(noTest.reply.lines.join('\n')).toContain('no test ran for src/nothing');
      expect(noTest.reply.code).toBe(2);
      expect(noTest.left).toEqual([]);
    });
  });
});
