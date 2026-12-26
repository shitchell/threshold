import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, emptyFolder, removeFolders, scratchTree, type Reply } from './gate/scratch';

const block = '## FRICTION M1-02\nused: none\nraw: 0\n- none';
const later = '## FRICTION M1-03\nused: none\nraw: 2\n- [docs] 1 call · tool: PLAN · did: read the entry twice · wanted: the folder named';
const misuses = [[], ['chunk'], ['chunk', '../M1-02'], ['chunk', 'held', '--cold'], ['phase', 'M1-02'], ['friction', 'nope'], ['nope', 'M1-02']];

const memberLine = (reply: Reply, id: string): string => reply.lines.find((line) => line.startsWith(`${id} `)) ?? '';
const baseline = (root: string): unknown => JSON.parse(readFileSync(join(root, '.ai/gate-baseline.json'), 'utf8'));

/** A tree with the subjects file and nothing else: no package is installed in it. */
function bareTree(): string {
  const root = emptyFolder();
  mkdirSync(join(root, 'tools'));
  writeFileSync(join(root, 'tools/gate.subjects.json'), '{ "C3": false, "C4": false, "P3": false }');
  return root;
}

const stray = `import { expect, it } from 'vitest';
import { double } from './double';

it('passes, and leaves a rejection nobody handles', () => {
  void Promise.reject(new Error('nobody handles this'));
  expect(double(1)).toBe(2);
});
`;
const twins = `import { expect, it } from 'vitest';
import { double } from './double';

it.each([3, 1])('is two', (n) => {
  expect(double(n)).toBe(2);
});
`;

/** A copy of the fixture tree with one more test file, and a list `<name>.list` whose one line names the test in it. */
function treeWith(name: string, spec: string, test: string): string {
  const root = scratchTree();
  writeFileSync(join(root, `src/${name}.spec.ts`), spec);
  writeFileSync(join(root, `tests/acceptance/${name}.list`), `what ${name}.spec.ts shows\n  src/${name}.spec.ts > ${test}\n`);
  return root;
}

/** Every real call of `gate` these tests read, made once and side by side: most run `tsc` and Vitest over a tree. */
async function everyCall() {
  const trees = { plain: scratchTree(), held: scratchTree(), ghost: scratchTree(), refusing: emptyFolder(), filing: emptyFolder() };
  const filed = async (): Promise<Reply> => {
    const first = await call('gate', ['friction', 'M1-P0'], { root: trees.filing, input: `## RESULT M1-02 · implementer\nstatus: done\n\n${block}\n` });
    await call('gate', ['friction', 'M1-P0'], { root: trees.filing, input: `${later}\n` });
    return first;
  };
  const [held, heldAccepted, ghost, bare, strayed, twinned, phase, unlisted, refused, filedFirst, ...misused] = await Promise.all([
    call('gate', ['chunk', 'held'], { root: trees.plain }),
    call('gate', ['chunk', 'held', '--accept'], { root: trees.held }),
    call('gate', ['chunk', 'ghost', '--accept'], { root: trees.ghost }),
    call('gate', ['chunk', 'held'], { root: bareTree() }),
    call('gate', ['chunk', 'stray'], { root: treeWith('stray', stray, 'passes, and leaves a rejection nobody handles') }),
    call('gate', ['chunk', 'twins'], { root: treeWith('twins', twins, 'is two') }),
    call('gate', ['phase', 'M9-P0'], { root: trees.plain }),
    call('gate', ['phase', 'M9-P7', '--cold', emptyFolder()], { root: trees.plain }),
    call('gate', ['friction', 'M1-P0'], { root: trees.refusing, input: 'all done\n' }),
    filed(),
    ...misuses.map((args) => call('gate', args, { root: emptyFolder() })),
  ]);
  return { trees, held, heldAccepted, ghost, bare, strayed, twinned, phase, unlisted, refused, filedFirst, misused };
}

let ran: Awaited<ReturnType<typeof everyCall>>;

beforeAll(async () => {
  ran = await everyCall();
}, 240_000);

afterAll(removeFolders);

describe('gate chunk', () => {
  describe('on a tree whose types, tests and list all hold', () => {
    it('prints one line for each of C1 to C5, then the aggregate', () => {
      expect(ran.held.lines.map((line) => line.slice(0, 2))).toEqual(['C1', 'C2', 'C3', 'C4', 'C5', 'ga']);
      expect(ran.held.lines.at(-1)).toContain('gate chunk held: skipped · 0 of 5 failed · 2 skipped');
    });

    it('reports C1, C2 and C5 as pass, each with its numbers', () => {
      expect(memberLine(ran.held, 'C1')).toContain('C1 types  pass  2 files · 0 errors');
      expect(memberLine(ran.held, 'C2')).toContain('C2 unit  pass  3 run (baseline 1) · 0 failed · 0 skipped');
      expect(memberLine(ran.held, 'C5')).toContain('C5 proof  pass  2 of 2 lines');
    });

    it('reports C3 and C4 as skipped-no-subject', () => {
      expect(memberLine(ran.held, 'C3')).toContain('C3 scenarios  skipped-no-subject');
      expect(memberLine(ran.held, 'C4')).toContain('C4 load  skipped-no-subject');
    });

    it('exits 3: something was skipped and nothing failed', () => {
      expect(ran.held.code).toBe(3);
    });

    it('leaves the baseline as it was', () => {
      expect(baseline(ran.trees.plain)).toEqual({ C2: { run: 1 } });
    });

    it('raises the baseline to the count that ran, when asked to accept', () => {
      expect(ran.heldAccepted.code).toBe(3);
      expect(baseline(ran.trees.held)).toEqual({ C2: { run: 3 } });
      expect(ran.heldAccepted.lines.at(-1)).toContain('1 → 3');
    });
  });

  describe('when a line of the list names a test id that does not exist', () => {
    it('reports C5 as FAIL and names the id', () => {
      expect(memberLine(ran.ghost, 'C5')).toContain('C5 proof  FAIL  1 of 2 lines');
      expect(ran.ghost.lines.join('\n')).toContain('src/double.spec.ts > double > a test nobody wrote');
    });

    it('exits 1', () => {
      expect(ran.ghost.code).toBe(1);
      expect(ran.ghost.lines.join('\n')).toContain('gate chunk ghost: FAIL · 1 of 5 failed · 2 skipped');
    });

    it('does not raise the baseline, even when asked to accept', () => {
      expect(ran.ghost.lines.at(-1)).toContain('baseline stays 1');
      expect(baseline(ran.trees.ghost)).toEqual({ C2: { run: 1 } });
    });
  });

  describe('in a tree where no package is installed', () => {
    it('reports a check that could not run as skipped, never as pass', () => {
      expect(memberLine(ran.bare, 'C1')).toContain('C1 types  skipped-no-tsc');
      expect(memberLine(ran.bare, 'C2')).toContain('C2 unit  skipped-no-vitest');
      expect(memberLine(ran.bare, 'C5')).toContain('C5 proof  skipped-no-vitest');
      expect(ran.bare.code).toBe(3);
    });
  });

  describe('when every test passes and Vitest still exits 1, for a rejection nobody handled', () => {
    it('reports C2 as FAIL with no failed test, and says how Vitest exited', () => {
      expect(memberLine(ran.strayed, 'C2')).toContain('C2 unit  FAIL  4 run (baseline 1) · 0 failed · 0 skipped');
      expect(ran.strayed.lines.join('\n')).toContain('Vitest exited 1');
    });

    it('exits 1', () => {
      expect(ran.strayed.code).toBe(1);
    });
  });

  describe('when two tests share one id and the first of them fails', () => {
    it('counts both, and reports C2 as FAIL', () => {
      expect(memberLine(ran.twinned, 'C2')).toContain('C2 unit  FAIL  5 run (baseline 1) · 1 failed · 0 skipped');
    });

    it('reports C5 as FAIL for the list line that names the id', () => {
      expect(memberLine(ran.twinned, 'C5')).toContain('C5 proof  FAIL  0 of 1 lines');
      expect(ran.twinned.lines.join('\n')).toContain('src/twins.spec.ts > is two failed');
    });

    it('exits 1', () => {
      expect(ran.twinned.code).toBe(1);
    });
  });
});

describe('gate phase', () => {
  it('prints one line for each of P1 to P3, then the aggregate', () => {
    expect(ran.phase.lines.map((line) => line.slice(0, 2))).toEqual(['P1', 'P2', 'P3', 'ga']);
  });

  it('reports P1 as pass while C3 and C4 have no subject', () => {
    expect(memberLine(ran.phase, 'P1')).toContain('P1 whole tree  pass  C1 pass · C2 pass · C3 skipped-no-subject · C4 skipped-no-subject');
  });

  it('reads the phase list and, in the last phase of a milestone, the milestone list too', () => {
    expect(memberLine(ran.phase, 'P2')).toContain('P2 acceptance  pass  1 of 1 lines of M9-P0.list');
    expect(memberLine(ran.phase, 'P2')).toContain('1 of 1 lines of M9.list');
  });

  it('reports P3 as skipped-no-subject, and exits 3', () => {
    expect(memberLine(ran.phase, 'P3')).toContain('P3 real processes  skipped-no-subject');
    expect(ran.phase.code).toBe(3);
  });

  it('adds P4 when it is given the home of a cold player, and reports it as skipped-no-subject', () => {
    expect(ran.unlisted.lines.filter((line) => !line.startsWith(' ')).map((line) => line.slice(0, 2))).toEqual(['P1', 'P2', 'P3', 'P4', 'ga']);
    expect(memberLine(ran.unlisted, 'P4')).toContain('P4 cold play  skipped-no-subject');
  });

  it('fails P2 for a phase that has no list, and exits 1', () => {
    expect(memberLine(ran.unlisted, 'P2')).toContain('P2 acceptance  FAIL');
    expect(ran.unlisted.code).toBe(1);
  });
});

describe('gate friction', () => {
  describe('given a reply with no FRICTION block', () => {
    it('names the missing block', () => {
      expect(ran.refused.lines).toHaveLength(1);
      expect(ran.refused.lines[0]).toContain('## FRICTION');
    });

    it('exits 1', () => {
      expect(ran.refused.code).toBe(1);
    });

    it('appends nothing', () => {
      expect(existsSync(join(ran.trees.refusing, '.ai/friction/M1-P0.md'))).toBe(false);
    });
  });

  describe('given a reply that ends with a well-formed block', () => {
    it('exits 0 and says where it filed the block', () => {
      expect(ran.filedFirst.code).toBe(0);
      expect(ran.filedFirst.lines[0]).toContain('.ai/friction/M1-P0.md');
    });

    it('appends each block, unedited, to the file of the phase', () => {
      expect(readFileSync(join(ran.trees.filing, '.ai/friction/M1-P0.md'), 'utf8')).toBe(`${block}\n\n${later}\n\n`);
    });
  });
});

describe('gate, asked for something it does not do', () => {
  it.each(misuses.map((args, at) => [args, at] as const))('prints one usage line and exits 2, given %j', (_, at) => {
    expect(ran.misused[at]?.code).toBe(2);
    expect(ran.misused[at]?.lines).toHaveLength(1);
    expect(ran.misused[at]?.lines[0]).toContain('usage: gate');
  });
});
