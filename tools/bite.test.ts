import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { biteCall, emptyFolder, removeFolders, scratchTree, type Reply } from './gate/scratch';

const none: Reply = { code: null, lines: [] };
const original = 'export const double = (n: number): number => n * 2;\n';
const tripled = ['--in', 'src/double.ts', '--replace', 'n * 2', 'n * 3'];

interface Bite {
  reply: Reply;
  record: string;
  file: string;
}

/** One real `bite` in a tree of its own, with what it left behind: the record and the file it broke. */
async function bite(args: string[]): Promise<Bite> {
  const root = scratchTree();
  const bites = join(emptyFolder(), 'bites.md');
  writeFileSync(bites, '');
  const reply = await biteCall(args, { root, env: { BITES_FILE: bites } });
  return { reply, record: readFileSync(bites, 'utf8'), file: readFileSync(join(root, 'src/double.ts'), 'utf8') };
}

describe('bite', () => {
  const blank: Bite = { reply: none, record: '', file: '' };
  let bitten = blank;
  let toothless = blank;
  let nameless = blank;
  let absent = blank;
  let byCommand = blank;
  let byGreenCommand = blank;
  let bySkippingCommand = blank;

  beforeAll(async () => {
    [bitten, toothless, nameless, absent, byCommand, byGreenCommand, bySkippingCommand] = await Promise.all([
      bite(['doubles a number', ...tripled]),
      bite(['cannot fail when double is broken', ...tripled]),
      bite(['a test nobody wrote', ...tripled]),
      bite(['doubles a number', '--in', 'src/double.ts', '--replace', 'n * 7', 'n * 3']),
      bite(['the source says n * 2', ...tripled, '--by', 'grep -q "n \\* 2" src/double.ts']),
      bite(['the file is there', ...tripled, '--by', 'test -f src/double.ts']),
      bite(['skipped, not failed', ...tripled, '--by', 'grep -q "n \\* 2" src/double.ts || exit 3']),
    ]);
  }, 120_000);

  afterAll(removeFolders);

  describe('against a test that goes red when the code is broken', () => {
    it('prints broken → red with what the test said, then restored → green, file identical', () => {
      const line = bitten.reply.lines.join('\n');
      expect(line).toContain('broken → red: expected 12 to be 8');
      expect(line).toContain('restored → green, file identical');
      expect(bitten.reply.code).toBe(0);
    });

    it('leaves the file as it was', () => {
      expect(bitten.file).toBe(original);
    });

    it('records one dated cycle', () => {
      expect(bitten.record.split('\n').filter((line) => line !== '')).toHaveLength(1);
      expect(bitten.record).toMatch(/^- \d{4}-\d{2}-\d{2} · /);
      expect(bitten.record).toContain('doubles a number');
      expect(bitten.record).toContain('src/double.ts');
    });
  });

  describe('against a test that cannot fail', () => {
    it('prints DID NOT BITE', () => {
      expect(toothless.reply.lines.join('\n')).toContain('DID NOT BITE');
    });

    it('exits 1', () => {
      expect(toothless.reply.code).toBe(1);
    });

    it('records nothing, and leaves the file as it was', () => {
      expect(toothless.record).toBe('');
      expect(toothless.file).toBe(original);
    });
  });

  describe('when it cannot make the cycle', () => {
    it('exits 2 and records nothing when no test has the name', () => {
      expect(nameless.reply.code).toBe(2);
      expect(nameless.reply.lines.join('\n')).toContain('a test nobody wrote');
      expect(nameless.record).toBe('');
      expect(nameless.file).toBe(original);
    });

    it('exits 2 and breaks nothing when the text to replace is not in the file exactly once', () => {
      expect(absent.reply.code).toBe(2);
      expect(absent.reply.lines.join('\n')).toContain('n * 7');
      expect(absent.record).toBe('');
      expect(absent.file).toBe(original);
    });
  });

  describe('with --by, where a command gives the verdict in place of a test', () => {
    it('records the cycle when the command fails on the broken file and passes on the restored one', () => {
      expect(byCommand.reply.lines.join('\n')).toContain('broken → red');
      expect(byCommand.reply.lines.join('\n')).toContain('restored → green, file identical');
      expect(byCommand.reply.code).toBe(0);
      expect(byCommand.record).toContain('the source says n * 2');
      expect(byCommand.file).toBe(original);
    });

    it('prints DID NOT BITE, exits 1 and records nothing when the command passes on the broken file', () => {
      expect(byGreenCommand.reply.lines.join('\n')).toContain('DID NOT BITE');
      expect(byGreenCommand.reply.code).toBe(1);
      expect(byGreenCommand.record).toBe('');
    });

    it('reads exit 3 as this build gives it — something was skipped and nothing failed — so it is not red', () => {
      expect(bySkippingCommand.reply.lines.join('\n')).toContain('DID NOT BITE');
      expect(bySkippingCommand.reply.code).toBe(1);
      expect(bySkippingCommand.record).toBe('');
    });
  });
});
