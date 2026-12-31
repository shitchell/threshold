import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { biteCall, committedTree, emptyFolder, removeFolders, scratchTree, type Reply } from '../gate/scratch';

const tripled = ['--in', 'src/double.ts', '--replace', 'n * 2', 'n * 3'];
const made = '· made in a copy · nothing recorded';
/**
 * A command that prints eleven lines and one as an error, and is red where `src/double.ts` triples: there it prints
 * that line of the file as well, thirteen lines in all, and twelve where it is green.
 */
const loud = `for n in 1 2 3 4 5 6 7 8 9 10 11; do echo "line $n"; done; echo 'said as an error' >&2; ! grep 'n \\* 3' src/double.ts`;
const numbered = (from: number): string[] => Array.from({ length: 12 - from }, (_, at) => `  line ${from + at}`);
const tripling = '  export const double = (n: number): number => n * 3;';
const none: Reply = { code: null, lines: [] };

/** One real `bite` with no test name, in a committed tree of its own. */
const inCopy = (args: string[]): Promise<Reply> => biteCall(args, { root: committedTree({ 'package.json': '{ "private": true, "type": "module" }\n' }), env: { TMPDIR: emptyFolder() } });

/** One real `bite` with a test name, in a tree of its own: what it printed, and the record it wrote. */
async function named(by: string): Promise<{ reply: Reply; record: string }> {
  const bites = join(emptyFolder(), 'bites.md');
  writeFileSync(bites, '');
  const reply = await biteCall(['the source says what double does', ...tripled, '--by', by], { root: scratchTree(), env: { BITES_FILE: bites } });
  return { reply, record: readFileSync(bites, 'utf8') };
}

describe("bite --by: what the command printed in a red run, its last lines", () => {
  let red = none;
  let green = none;
  let several = none;
  let recorded = { reply: none, record: '' };
  let stillRed = { reply: none, record: '' };
  let toothless = { reply: none, record: '' };

  beforeAll(async () => {
    const breaks = join(emptyFolder(), 'breaks.json');
    writeFileSync(breaks, JSON.stringify([{ in: 'src/double.ts', replace: 'n * 2', with: 'n * 3' }, { in: 'src/double.ts', replace: 'n * 2', with: '2 * n' }]));
    [red, green, several, recorded, stillRed, toothless] = await Promise.all([
      inCopy([...tripled, '--by', loud]),
      inCopy(['--in', 'src/double.ts', '--replace', 'n * 2', '2 * n', '--by', loud]),
      inCopy(['--breaks', breaks, '--by', loud]),
      named(loud),
      named("echo 'always says this'; false"),
      named("echo 'says this and passes'"),
    ]);
  }, 120_000);

  afterAll(removeFolders);

  describe('in a copy, with no test name', () => {
    it('prints under the red line the last ten lines of what the command printed in that run, as it printed them, and then the count line', () => {
      expect(red.lines).toEqual([`red: ${loud} · exit 1`, ...numbered(4), '  said as an error', tripling, `1 red of 1 run ${made}`]);
      expect(red.code).toBe(0);
    });

    it('prints nothing of a run in which the command stayed green', () => {
      expect(green.lines).toEqual([`0 red of 1 run ${made}`]);
      expect(green.code).toBe(1);
    });

    it('prints them under the red line of each break of a --breaks file that turned the command red, and nothing under one that did not', () => {
      expect(several.lines).toEqual([
        `2 breaks · each runs ${loud}`,
        'break 1: src/double.ts · n * 2 → n * 3',
        `red: ${loud} · exit 1`,
        ...numbered(4),
        '  said as an error',
        tripling,
        '1 red of 1 run',
        'break 2: src/double.ts · n * 2 → 2 * n',
        '0 red of 1 run',
        `2 breaks · 1 turned something red ${made}`,
      ]);
    });
  });

  describe('with a test name', () => {
    it('prints them for the red run and for the run with the break put back, each under a heading of its own, and then the line of the cycle as it was', () => {
      expect(recorded.reply.lines).toEqual([
        'the red run, its last lines:',
        ...numbered(4),
        tripling,
        '  said as an error',
        'the run with the break put back, its last lines:',
        ...numbered(3),
        '  said as an error',
        expect.stringMatching(/^broken → red: said as an error · restored → green, file identical · recorded in \S+bites\.md$/),
      ]);
      expect(recorded.reply.code).toBe(0);
    });

    it('records the cycle as one line, which holds none of them', () => {
      expect(recorded.record.split('\n')).toEqual([expect.stringMatching(/ · the source says what double does · src\/double\.ts: .* · broken → red: said as an error · restored → green, file identical$/), '']);
      expect(recorded.record).not.toContain('line 4');
    });

    it('prints both where the command is still red with the break put back, and records nothing', () => {
      expect(stillRed.reply.lines).toEqual([
        'the red run, its last lines:',
        '  always says this',
        'the run with the break put back, its last lines:',
        '  always says this',
        'broken → red: always says this · restored → STILL RED: always says this · nothing recorded',
      ]);
      expect(stillRed.reply.code).toBe(1);
      expect(stillRed.record).toBe('');
    });

    it('prints DID NOT BITE alone where the command stayed green on the broken file: no run was red', () => {
      expect(toothless.reply.lines).toEqual([expect.stringMatching(/^DID NOT BITE: /)]);
      expect(toothless.reply.code).toBe(1);
    });
  });
});
