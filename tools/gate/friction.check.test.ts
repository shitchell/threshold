import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, committedTree, git, removeFolders, type Printed } from './scratch';

/** A reply as a worker ends it: its result, then a FRICTION block of two lines, one of them a `cannot`. */
const block = [
  '## FRICTION M1-P2-T4',
  'used: do×3 (1 refused) · look×2 · median 5 lines',
  'raw: 0',
  '- [wait] 2 calls · tool: gate · did: ran `gate chunk` and waited for its notice · wanted: a whole run that ends in one call',
  '- [cannot] tool: do · did: nothing worked · wanted: to answer the question an `fx.ask` put to me',
].join('\n');
const reply = `## RESULT M1-P2-T4 · implementer\nstatus: done\n\n${block}\n`;
const earlier = '## FRICTION M1-16\nused: none\nraw: 0\n- none';

const refusals: [given: string, input: string, words: string][] = [
  ['no FRICTION block', 'all done\n', 'no FRICTION block'],
  ['a block with no used: line', '## FRICTION M1-P2-T4\nraw: 0\n- none\n', 'the line after the header must be "used: …"'],
  ['a friction line of a kind that does not exist', '## FRICTION M1-P2-T4\nused: none\nraw: 0\n- [wish] 1 calls · tool: gate · did: one thing · wanted: another\n', 'not a friction line'],
];

const misuses: [given: string, args: string[]][] = [
  ['--check where the phase goes', ['friction', '--check', 'M9-P0']],
  ['--check twice', ['friction', 'M9-P0', '--check', '--check']],
  ['--check and --serial', ['friction', 'M9-P0', '--check', '--serial']],
  ['--check and one more word', ['friction', 'M9-P0', '--check', 'M9-P1']],
  ['gate chunk with --check', ['chunk', 'held', '--check']],
  ['gate phase with --check', ['phase', 'M9-P0', '--check']],
];

const filed = '.ai/friction/M9-P0.md';

/**
 * Three trees, each a repository with one commit. In `checking` every call is a `--check`. In `filing` one block is
 * filed, then the reply is checked, then it is filed: the same calls without the flag. In `misusing` every call is
 * one the tool does not do, each given the reply that a filing would take.
 */
let ran: {
  trees: { checking: string; filing: string; misusing: string };
  checked: Printed;
  checkedBesideOne: Printed;
  plain: Printed;
  refusedChecks: Printed[];
  refusedFilings: Printed[];
  misused: Printed[];
  besideOne: string;
};

beforeAll(async () => {
  const trees = { checking: committedTree(), filing: committedTree(), misusing: committedTree() };
  const friction = (root: string, input: string, ...flags: string[]): Promise<Printed> => call('gate', ['friction', 'M9-P0', ...flags], { root, input });
  const inFiling = async (): Promise<{ checkedBesideOne: Printed; besideOne: string; plain: Printed }> => {
    await friction(trees.filing, `${earlier}\n`);
    const checkedBesideOne = await friction(trees.filing, reply, '--check');
    const besideOne = readFileSync(join(trees.filing, filed), 'utf8');
    return { checkedBesideOne, besideOne, plain: await friction(trees.filing, reply) };
  };
  const [checked, filing, refusedChecks, refusedFilings, misused] = await Promise.all([
    friction(trees.checking, reply, '--check'),
    inFiling(),
    Promise.all(refusals.map(([, input]) => friction(trees.checking, input, '--check'))),
    Promise.all(refusals.map(([, input]) => friction(trees.misusing, input))),
    Promise.all(misuses.map(([, args]) => call('gate', args, { root: trees.misusing, input: reply }))),
  ]);
  ran = { trees, checked, ...filing, refusedChecks, refusedFilings, misused };
}, 120_000);

afterAll(removeFolders);

describe('gate friction --check', () => {
  describe('given a reply that ends with a block the filing takes', () => {
    it('prints the one line gate friction prints for that reply, with would file where that says filed', () => {
      expect(ran.plain.lines).toEqual([`filed M1-P2-T4 in ${filed} · 2 lines · 1 cannot`]);
      expect(ran.checked.lines).toEqual([`would file M1-P2-T4 in ${filed} · 2 lines · 1 cannot`]);
      expect(ran.checked.lines).toEqual(ran.checked.out);
    });

    it('exits 0', () => {
      expect(ran.checked.code).toBe(0);
    });

    it('writes no file: the file of the phase is not there, and git status of the tree prints nothing', () => {
      expect(existsSync(join(ran.trees.checking, filed))).toBe(false);
      expect(git(ran.trees.checking, 'status', '--porcelain')).toEqual([]);
    });

    it('leaves the file of the phase as it was, where a block was filed before', () => {
      expect(ran.checkedBesideOne.lines).toEqual(ran.checked.lines);
      expect(ran.besideOne).toBe(`${earlier}\n\n`);
    });
  });

  describe('given a block the filing refuses', () => {
    it.each(refusals.map(([given, , words], at) => [given, words, at] as const))('refuses %s with the words and the exit code of gate friction, and writes no file', (_, words, at) => {
      expect(ran.refusedChecks[at]?.lines).toHaveLength(1);
      expect(ran.refusedChecks[at]?.lines[0]).toContain(words);
      expect(ran.refusedChecks[at]?.lines).toEqual(ran.refusedFilings[at]?.lines);
      expect([ran.refusedChecks[at]?.code, ran.refusedFilings[at]?.code]).toEqual([1, 1]);
      expect(existsSync(join(ran.trees.checking, filed))).toBe(false);
    });
  });

  describe('left out', () => {
    it('changes nothing in gate friction: it says filed, exits 0, and appends the block, unedited, after the one filed before', () => {
      expect(ran.plain.lines[0]).toMatch(/^filed M1-P2-T4 in /);
      expect(ran.plain.code).toBe(0);
      expect(readFileSync(join(ran.trees.filing, filed), 'utf8')).toBe(`${earlier}\n\n${block}\n\n`);
    });
  });

  describe('asked for something it does not do', () => {
    it.each(misuses.map(([given], at) => [given, at] as const))('prints one line, the usage line, and exits 2, given %s', (_, at) => {
      expect(ran.misused[at]?.lines).toHaveLength(1);
      expect(ran.misused[at]?.lines[0]).toMatch(/^usage: gate chunk /);
      expect(ran.misused[at]?.code).toBe(2);
    });

    it('files nothing for any of them, though each was given a reply the filing takes', () => {
      expect(existsSync(join(ran.trees.misusing, filed))).toBe(false);
      expect(git(ran.trees.misusing, 'status', '--porcelain')).toEqual([]);
    });

    it('names --check in the usage line, after the phase of gate friction', () => {
      expect(ran.misused[0]?.lines[0]).toContain(' · gate friction <phase> [--check] · ');
    });
  });
});
