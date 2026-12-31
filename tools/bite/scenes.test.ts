import { chmodSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { biteCall, committedTree, emptyFolder, git, removeFolders, type Reply } from '../gate/scratch';

/**
 * What each tree here commits as its text client. Asked to `run` scenario files, it prints what the runner prints: for
 * each file that fails, two `FAIL` lines, then the summary, and it exits 1 when a file failed. A file that holds
 * `nobody` fails; one that holds `doubles` fails where `src/double.ts` triples; and at one that holds `crashes` it ends
 * there with 2, and no summary, where `src/double.ts` triples.
 */
const runner = `#!/bin/sh
shift
failed=0
doubles() { ! grep -q 'n \\* 3' src/double.ts; }
for file in "$@"; do
  test -f "$file" || { echo "there is no file or folder $file" >&2; exit 2; }
  if grep -q crashes "$file" && ! doubles; then echo 'the runner fell over' >&2; exit 2; fi
  if grep -q nobody "$file" || { grep -q doubles "$file" && ! doubles; }; then
    failed=$((failed + 1))
    echo "FAIL $(basename "$file"):3 a line that nobody printed"
    echo "FAIL $(basename "$file"):5 and a second line"
  fi
done
echo "$# files · $(($# - failed)) passed · $failed failed · 0 skipped"
test "$failed" -eq 0
`;

const [doubles, calm, always, crashes] = ['tests/scenarios/doubles.scn', 'tests/scenarios/calm.scn', 'tests/scenarios/always.scn', 'tests/scenarios/crashes.scn'];
const spec = 'src/double.spec.ts';
const tripled = ['--in', 'src/double.ts', '--replace', 'n * 2', 'n * 3'];
const made = '· made in a copy · nothing recorded';
const redTest = 'red: src/double.spec.ts > double > doubles a number';
const redScene = `red: ${doubles} · FAIL doubles.scn:3 a line that nobody printed`;

interface Probe {
  reply: Reply;
  /** What `git status --porcelain` printed in the tree after the call. */
  status: string[];
  /** What the call left in its temporary folder, tsx's own cache aside. */
  left: string[];
}

/** One real `bite` with no test name, in a committed tree of its own whose text client is `runner`. */
async function bite(args: string[]): Promise<Probe> {
  const root = committedTree({
    'package.json': '{ "private": true, "type": "module" }\n',
    'bin/threshold': runner,
    [doubles]: 'a file that doubles: it fails where double triples\n',
    [calm]: 'a file that passes whatever double gives\n',
    [always]: 'a line that nobody printed\n',
    [crashes]: 'a file at which the runner crashes\n',
  });
  chmodSync(join(root, 'bin/threshold'), 0o755);
  git(root, 'commit', '-q', '-am', 'the runner can be run');
  const temporary = emptyFolder();
  const reply = await biteCall(args, { root, env: { GATE_ROOT: root, TMPDIR: temporary } });
  return { reply, status: git(root, 'status', '--porcelain'), left: readdirSync(temporary).filter((name) => !name.startsWith('tsx-')) };
}

const blank: Probe = { reply: { code: null, lines: [] }, status: ['not run'], left: ['not run'] };

describe('bite, given no test name and .scn files among the paths after --', () => {
  let mixed = blank;
  let alone = blank;
  let alreadyRed = blank;
  let harmless = blank;
  let crashed = blank;
  let several = blank;
  let absent = blank;
  let byRunner = blank;

  beforeAll(async () => {
    const breaks = join(emptyFolder(), 'breaks.json');
    writeFileSync(breaks, JSON.stringify([{ in: 'src/double.ts', replace: 'n * 2', with: 'n * 3' }, { in: 'src/double.ts', replace: 'n * 2', with: '2 * n' }]));
    [mixed, alone, alreadyRed, harmless, crashed, several, absent, byRunner] = await Promise.all([
      bite([...tripled, '--', spec, doubles, calm]),
      bite([...tripled, '--', doubles]),
      bite([...tripled, '--', always, doubles]),
      bite(['--in', 'src/double.ts', '--replace', 'n * 2', '2 * n', '--', doubles, calm]),
      bite([...tripled, '--', crashes, calm]),
      bite(['--breaks', breaks, '--never-red', '--', spec, doubles, calm]),
      bite([...tripled, '--', spec, 'tests/scenarios/none.scn']),
      bite([...tripled, '--by', `threshold run ${doubles}`]),
    ]);
  }, 240_000);

  afterAll(removeFolders);

  describe('with --in and --replace', () => {
    it("has the copy's own runner play them under the break: a file that fails is one red line that holds its first FAIL line, after the red tests", () => {
      expect(mixed.reply.lines.slice(0, -1)).toEqual([redTest, redScene]);
      expect(mixed.reply.code).toBe(0);
    });

    it('counts each scenario file among what ran, and says in the count line how many of them were scenario files', () => {
      expect(mixed.reply.lines.at(-1)).toBe(`2 red of 5 run (2 scenario files) ${made}`);
    });

    it('runs no test of Vitest where every path is a .scn', () => {
      expect(alone.reply.lines).toEqual([redScene, `1 red of 1 run (1 scenario file) ${made}`]);
      expect(alone.reply.code).toBe(0);
    });

    it('names a scenario file that is red in the copy without the break, and does not count it', () => {
      expect(alreadyRed.reply.lines).toEqual([redScene, `red without the break: ${always}`, `1 red of 2 run (2 scenario files), 1 red without the break ${made}`]);
      expect(alreadyRed.reply.code).toBe(0);
    });

    it('prints the count line alone, with 0 red, and exits 1 when no scenario file fails under the break', () => {
      expect(harmless.reply.lines).toEqual([`0 red of 2 run (2 scenario files) ${made}`]);
      expect(harmless.reply.code).toBe(1);
    });

    it('is red for each file by how the runner exited and what it said last, when the run under the break ends with no FAIL line', () => {
      const exited = 'threshold run exited 2 · the runner fell over';
      expect(crashed.reply.lines).toEqual([`red: ${crashes} · ${exited}`, `red: ${calm} · ${exited}`, `2 red of 2 run (2 scenario files) ${made}`]);
      expect(crashed.reply.code).toBe(0);
    });

    it('makes its break, and writes nothing in the tree and leaves no copy behind', () => {
      expect(mixed.reply.code).toBe(0);
      expect(mixed.status).toEqual([]);
      expect(mixed.left).toEqual([]);
    });
  });

  describe('with --breaks', () => {
    it('plays them in every run: under each break its red lines and a count line that says how many of what ran were scenario files', () => {
      expect(several.reply.lines.slice(0, 7)).toEqual([
        `2 breaks · each runs ${spec} ${doubles} ${calm}`,
        'break 1: src/double.ts · n * 2 → n * 3',
        redTest,
        redScene,
        '2 red of 5 run (2 scenario files)',
        'break 2: src/double.ts · n * 2 → 2 * n',
        '0 red of 5 run (2 scenario files)',
      ]);
      expect(several.reply.code).toBe(1);
    });

    it('names with --never-red a scenario file that no break turned red, and not the one a break did', () => {
      const never = several.reply.lines.filter((line) => line.startsWith('never red: '));
      expect(never).toHaveLength(3);
      expect(never).toContain(`never red: ${calm}`);
      expect(never).not.toContain(`never red: ${doubles}`);
      expect(several.reply.lines.at(-1)).toBe(`2 breaks · 1 turned something red · 3 tests never red ${made}`);
    });
  });

  describe('with --by and the runner as its command', () => {
    it("prints under the red line what the copy's runner printed: its FAIL lines and its summary", () => {
      expect(byRunner.reply.lines).toEqual([
        `red: threshold run ${doubles} · exit 1`,
        '  FAIL doubles.scn:3 a line that nobody printed',
        '  FAIL doubles.scn:5 and a second line',
        '  1 files · 0 passed · 1 failed · 0 skipped',
        `1 red of 1 run ${made}`,
      ]);
      expect(byRunner.reply.code).toBe(0);
    });
  });

  describe('when it cannot make the run', () => {
    it('prints the usage line, which says that a .scn is played by threshold run, and exits 2 at a .scn that the copy does not hold', () => {
      expect(absent.reply.lines).toEqual([expect.stringMatching(/^usage: bite .*-- <test files or folders, a \.scn file played by threshold run>\].* · no file tests\/scenarios\/none\.scn in the committed tree$/)]);
      expect(absent.reply.code).toBe(2);
      expect(absent.left).toEqual([]);
    });
  });
});
