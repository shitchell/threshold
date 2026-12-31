import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { below, call, committedTree, emptyFolder, git, removeFolders, scratchTree, type Printed, type Reply } from './gate/scratch';

const repository = fileURLToPath(new URL('..', import.meta.url));

const block = '## FRICTION M1-02\nused: none\nraw: 0\n- none';
const later = '## FRICTION M1-03\nused: none\nraw: 2\n- [docs] 1 call · tool: PLAN · did: read the entry twice · wanted: the folder named';
const misuses = [[], ['chunk'], ['chunk', '../M1-02'], ['chunk', 'held', '--cold'], ['phase', 'M1-02'], ['friction', 'nope'], ['nope', 'M1-02'], ['test'], ['test', '-t', 'double'], ['test', 'src', '-t'], ['test', 'src', '--watch'], ['test', ''], ['chunk', 'held', '--serial', '--serial'], ['friction', 'M9-P0', '--serial']];

const memberLine = (reply: Reply, id: string): string => reply.lines.find((line) => line.startsWith(`${id} `)) ?? '';
const baseline = (root: string): unknown => JSON.parse(readFileSync(join(root, '.ai/gate-baseline.json'), 'utf8'));

/** The member lines a call wrote as each member ended, in the order they ended. */
const ended = (reply: Reply): string[] => reply.lines.filter((line) => line.startsWith('ended: ')).map((line) => line.slice('ended: '.length));
const seconds = / · \d+\.\d s$/;
/** What a call printed, without the line that names its report, the seconds of each line and the load: what the two schedules must agree on for one tree. */
const timeless = (reply: Printed): string[] => reply.out.filter((line) => !line.startsWith('report: ')).map((line) => line.replace(seconds, '').replace(/ · load \d+\.\d$/, ''));
/** The line of its report, the members and the last lines of what a call printed, each by its first two letters: a failure's own lines are left out. */
const shape = (reply: Printed): string[] => reply.out.filter((line) => !line.startsWith(' ')).map((line) => line.slice(0, 2));

/**
 * A tree in which one member fails and another ends by throwing, while C2 runs on: a type error for C1, and for C4 a
 * file where it reads the folder of the Games.
 */
function treeOfTwoLosses(): string {
  const root = scratchTree();
  writeFileSync(join(root, 'src/wrong.ts'), "export const wrong: number = 'a word';\n");
  writeFileSync(join(root, 'tools/gate.subjects.json'), '{ "C3": false, "C4": true, "P3": false }');
  writeFileSync(join(root, 'games'), 'a file, where C4 reads a folder\n');
  return root;
}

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

const five = `import { expect, it } from 'vitest';
import { double } from './double';

it('is five', () => {
  expect(double(2)).toBe(5);
});

it('is four', () => {
  expect(double(2)).toBe(4);
});
`;
const unloaded = `import { expect, it } from 'vitest';
import { triple } from './triple';

it('is six', () => {
  expect(triple(2)).toBe(6);
});
`;
/** Starts the text client twice — naming no home, then a home of its own — and notes the home it was given. */
const starts = `import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('starts a client and names no home', () => {
  writeFileSync('home.note', process.env.THRESHOLD_HOME ?? 'none');
  expect(spawnSync('bin/threshold', ['help'], { stdio: 'ignore' }).status).toBe(0);
});

it('starts a client with a home of its own', () => {
  const env = { ...process.env, THRESHOLD_HOME: join(process.cwd(), 'kept') };
  expect(spawnSync('bin/threshold', ['help'], { stdio: 'ignore', env }).status).toBe(0);
});
`;

/**
 * A tree whose C4 has a subject — one fixture to refuse — and whose tests start the text client. Its `bin/threshold`
 * is this repository's.
 */
function treeWithClient(): string {
  const fixture = 'tests/fixtures/refused/no-spine/bare/game.ts';
  const root = committedTree({
    'tools/gate.subjects.json': '{ "C3": false, "C4": true, "P3": false }',
    'bin/threshold': `#!/bin/sh\nexec "${join(repository, 'bin/threshold')}" "$@"\n`,
    [fixture]: readFileSync(join(repository, fixture), 'utf8'),
    'src/starts.spec.ts': starts,
  });
  chmodSync(join(root, 'bin/threshold'), 0o755);
  return root;
}

/** What makes a tree a package, as this repository is one: Vitest then keeps its own cache under `node_modules`, which is no file of the tree. */
const packaged = { 'package.json': '{ "private": true, "type": "module" }\n' };

/** The names of what a folder holds. */
const held = (folder: string): string[] => readdirSync(folder);

/** A copy of the fixture tree with one more test file, and a list `<name>.list` whose one line names the test in it. */
function treeWith(name: string, spec: string, test: string): string {
  const root = scratchTree();
  writeFileSync(join(root, `src/${name}.spec.ts`), spec);
  writeFileSync(join(root, `tests/acceptance/${name}.list`), `what ${name}.spec.ts shows\n  src/${name}.spec.ts > ${test}\n`);
  return root;
}

/** Every real call of `gate` these tests read, made once and side by side: most run `tsc` and Vitest over a tree. */
async function everyCall() {
  const trees = { plain: scratchTree(), held: scratchTree(), ghost: scratchTree(), refusing: emptyFolder(), filing: emptyFolder(), series: scratchTree(), lost: treeOfTwoLosses() };
  const reported = { green: committedTree(packaged), mixed: committedTree({ ...packaged, 'src/five.spec.ts': five, 'src/unloaded.spec.ts': unloaded, 'src/stray.spec.ts': stray }) };
  const clients = { homed: treeWithClient(), unhomed: treeWithClient(), tested: treeWithClient() };
  const caller = { home: emptyFolder(), temporary: emptyFolder(), state: emptyFolder(), temporaryOfNoHome: emptyFolder(), homeOfTest: emptyFolder() };
  const test = (root: string, ...args: string[]): Promise<Reply> => call('gate', ['test', ...args], { root }).then(below);
  const tested = Promise.all([
    test(reported.green, 'src/double.spec.ts'),
    test(reported.green, 'src', '-t', 'keeps zero'),
    test(reported.green, 'src', '-t', 'no test has this name'),
    test(reported.green, 'lib'),
    test(reported.mixed, 'src/five.spec.ts', 'src/double.spec.ts'),
    test(reported.mixed, 'src/unloaded.spec.ts'),
    test(reported.mixed, 'src/stray.spec.ts'),
    test(bareTree(), 'src'),
  ]);
  const started = Promise.all([
    call('gate', ['chunk', 'held'], { root: clients.homed, env: { THRESHOLD_HOME: caller.home, TMPDIR: caller.temporary } }),
    call('gate', ['chunk', 'held'], { root: clients.unhomed, env: { THRESHOLD_HOME: undefined, XDG_STATE_HOME: caller.state, TMPDIR: caller.temporaryOfNoHome } }),
    call('gate', ['test', 'src/starts.spec.ts'], { root: clients.tested, env: { THRESHOLD_HOME: caller.homeOfTest } }),
  ]);
  const scheduled = Promise.all([
    call('gate', ['chunk', 'held', '--accept', '--serial'], { root: trees.series }),
    call('gate', ['chunk', 'held', '--accept'], { root: trees.lost }),
    call('gate', ['chunk', 'held', '--serial', '--accept'], { root: trees.lost }),
    call('gate', ['phase', 'M9-P0', '--serial'], { root: trees.plain }),
  ]);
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
  const [green, named, unnamed, nowhere, red, notLoaded, ended, unstarted] = await tested;
  const [homed, unhomed, homedTest] = await started;
  const [series, lostBeside, lostSeries, phaseSeries] = await scheduled;
  return {
    ...{ series, lostBeside, lostSeries, phaseSeries },
    ...{ trees, held, heldAccepted, ghost, bare, strayed, twinned, phase, unlisted, refused, filedFirst, misused },
    report: { trees: reported, green, named, unnamed, nowhere, red, notLoaded, ended, unstarted },
    client: { trees: clients, caller, homed, unhomed, homedTest },
  };
}

let ran: Awaited<ReturnType<typeof everyCall>>;

beforeAll(async () => {
  ran = await everyCall();
}, 240_000);

afterAll(removeFolders);

describe('gate chunk', () => {
  describe('on a tree whose types, tests and list all hold', () => {
    it('prints one line for each of C1 to C5, then the aggregate', () => {
      expect(ran.held.out.map((line) => line.slice(0, 2))).toEqual(['re', 'C1', 'C2', 'C3', 'C4', 'C5', 'ga']);
      expect(ran.held.out.at(-1)).toContain('gate chunk held: skipped · 0 of 5 failed · 2 skipped');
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
      expect(ran.heldAccepted.out.at(-1)).toContain('1 → 3');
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
      expect(ran.ghost.out.at(-1)).toContain('baseline stays 1');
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

describe('gate chunk, its members side by side', () => {
  it('writes the line of each member that ran when that member ends, C5 after C2, whose report it reads', () => {
    const order = ended(ran.held).map((line) => line.slice(0, 2));
    expect([...order].sort()).toEqual(['C1', 'C2', 'C5']);
    expect(order.indexOf('C2')).toBeLessThan(order.indexOf('C5'));
    for (const line of ended(ran.held)) expect(ran.held.out).toContain(line);
  });

  it('prints the lines in member order at the end, each member that ran ending in its seconds, then the aggregate', () => {
    expect(shape(ran.held)).toEqual(['re', 'C1', 'C2', 'C3', 'C4', 'C5', 'ga']);
    for (const id of ['C1', 'C2', 'C5']) expect(memberLine(ran.held, id)).toMatch(seconds);
    for (const id of ['C3', 'C4']) expect(memberLine(ran.held, id)).not.toMatch(seconds);
  });

  it('keeps what it writes as members end out of what it prints', () => {
    expect(ran.held.out.filter((line) => line.startsWith('ended: '))).toEqual([]);
    expect(ran.held.lines).toHaveLength(ran.held.out.length + 3);
  });
});

describe('gate chunk --serial', () => {
  it('runs the members one after another: each ends before the next starts, in member order', () => {
    expect(ended(ran.series).map((line) => line.slice(0, 2))).toEqual(['C1', 'C2', 'C5']);
  });

  it('prints the lines side by side prints, each member that ran with its seconds, and exits as it does', () => {
    expect(timeless(ran.series)).toEqual(timeless(ran.heldAccepted));
    expect(memberLine(ran.series, 'C2')).toMatch(seconds);
    expect(ran.series.code).toBe(ran.heldAccepted.code);
  });

  it('raises the baseline where side by side does, when asked to accept', () => {
    expect(baseline(ran.trees.series)).toEqual(baseline(ran.trees.held));
    expect(ran.series.out.at(-1)).toContain('1 → 3');
  });
});

describe('gate chunk, when one member fails and another ends by throwing while the others still run', () => {
  it('reports the one as FAIL with its numbers, and the other as FAIL with what it threw', () => {
    expect(memberLine(ran.lostBeside, 'C1')).toContain('C1 types  FAIL  3 files · 1 errors');
    expect(memberLine(ran.lostBeside, 'C4')).toContain('C4 load  FAIL  it ended by throwing: ENOTDIR');
  });

  it('misses the line of no member at the end, and exits 1', () => {
    expect(shape(ran.lostBeside)).toEqual(['re', 'C1', 'C2', 'C3', 'C4', 'C5', 'ga', 'ba']);
    expect(memberLine(ran.lostBeside, 'C2')).toContain('C2 unit  pass  3 run (baseline 1)');
    expect(memberLine(ran.lostBeside, 'C5')).toContain('C5 proof  pass  2 of 2 lines');
    expect(ran.lostBeside.out.join('\n')).toContain('gate chunk held: FAIL · 2 of 5 failed · 1 skipped');
    expect(ran.lostBeside.code).toBe(1);
  });

  it('gives the lines and the exit code the run in series gives', () => {
    expect(timeless(ran.lostBeside)).toEqual(timeless(ran.lostSeries));
    expect(ran.lostBeside.code).toBe(ran.lostSeries.code);
    expect(ran.lostSeries.code).toBe(1);
  });

  it('does not raise the baseline when asked to accept, as in series, though more tests ran than it holds', () => {
    for (const reply of [ran.lostBeside, ran.lostSeries]) expect(reply.out.at(-1)).toContain('baseline stays 1: the gate failed');
    expect(baseline(ran.trees.lost)).toEqual({ C2: { run: 1 } });
  });
});

describe('gate phase', () => {
  it('prints one line for each of P1 to P3, then the aggregate', () => {
    expect(ran.phase.out.map((line) => line.slice(0, 2))).toEqual(['re', 'P1', 'P2', 'P3', 'ga']);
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
    expect(shape(ran.unlisted)).toEqual(['re', 'P1', 'P2', 'P3', 'P4', 'ga']);
    expect(memberLine(ran.unlisted, 'P4')).toContain('P4 cold play  skipped-no-subject');
  });

  it('writes the line of each member as it ends: those of C1 and C2 before that of P1, and that of P2 after it', () => {
    const order = ended(ran.phase).map((line) => line.slice(0, 2));
    expect([...order].sort()).toEqual(['C1', 'C2', 'P1', 'P2']);
    expect(order.indexOf('P1')).toBeGreaterThan(Math.max(order.indexOf('C1'), order.indexOf('C2')));
    expect(order.indexOf('P2')).toBeGreaterThan(order.indexOf('P1'));
  });

  it('ends the lines of P1 and P2 in their seconds, and under --serial prints the same lines and exits the same', () => {
    for (const id of ['P1', 'P2']) expect(memberLine(ran.phase, id)).toMatch(seconds);
    expect(memberLine(ran.phase, 'P3')).not.toMatch(seconds);
    expect(timeless(ran.phaseSeries)).toEqual(timeless(ran.phase));
    expect(ended(ran.phaseSeries).map((line) => line.slice(0, 2))).toEqual(['C1', 'C2', 'P1', 'P2']);
    expect(ran.phaseSeries.code).toBe(ran.phase.code);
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

describe('gate test', () => {
  const count = (reply: Reply): string => reply.lines.at(-1) ?? '';

  describe('over a file whose tests pass', () => {
    it('prints one line, the count and the seconds, and exits 0', () => {
      expect(ran.report.green.lines).toHaveLength(1);
      expect(count(ran.report.green)).toMatch(/^0 red of 3 run · \d+\.\d s$/);
      expect(ran.report.green.code).toBe(0);
    });
  });

  describe('given -t and part of a test name', () => {
    it('runs only the tests whose name holds it', () => {
      expect(count(ran.report.named)).toContain('0 red of 1 run · ');
      expect(ran.report.named.code).toBe(0);
    });

    it('exits 1 when no test has that name: none ran', () => {
      expect(count(ran.report.unnamed)).toContain('0 red of 0 run · ');
      expect(ran.report.unnamed.code).toBe(1);
    });
  });

  describe('over a folder that holds no test file', () => {
    it('counts 0 run, and exits 1', () => {
      expect(count(ran.report.nowhere)).toContain('0 red of 0 run · ');
      expect(ran.report.nowhere.code).toBe(1);
    });
  });

  describe('over files of which one test is red', () => {
    it('prints one red line, the test id and the first line of its failure, then the count', () => {
      expect(ran.report.red.lines).toHaveLength(2);
      expect(ran.report.red.lines[0]).toBe('red: src/five.spec.ts > is five · expected 4 to be 5');
      expect(count(ran.report.red)).toContain('1 red of 5 run · ');
    });

    it('exits 1', () => {
      expect(ran.report.red.code).toBe(1);
    });
  });

  describe('over a file that does not load', () => {
    it('names it as gate chunk does, counts no red test, and exits 1', () => {
      expect(ran.report.notLoaded.lines).toHaveLength(2);
      expect(ran.report.notLoaded.lines[0]).toContain('not loaded: src/unloaded.spec.ts: ');
      expect(count(ran.report.notLoaded)).toContain('0 red of 0 run · ');
      expect(ran.report.notLoaded.code).toBe(1);
    });
  });

  describe('over a file whose test passes and which leaves a rejection nobody handles', () => {
    it('says how Vitest exited, counts no red test, and exits 1', () => {
      expect(ran.report.ended.lines[0]).toBe('Vitest exited 1, and its report names no failed test');
      expect(count(ran.report.ended)).toContain('0 red of 1 run · ');
      expect(ran.report.ended.code).toBe(1);
    });
  });

  describe('in a tree where no package is installed', () => {
    it('says that Vitest did not start, counts 0 run, and exits 1', () => {
      expect(ran.report.unstarted.lines[0]).toContain('node_modules/.bin/vitest did not start');
      expect(count(ran.report.unstarted)).toContain('0 red of 0 run · ');
      expect(ran.report.unstarted.code).toBe(1);
    });
  });

  describe('given nothing to run', () => {
    it('prints the usage line, which names gate test, and exits 2', () => {
      const reply = ran.misused[misuses.findIndex((args) => args.join(' ') === 'test')];
      expect(reply?.lines).toHaveLength(1);
      expect(reply?.lines[0]).toContain("gate test <file or folder…> [-t '<part of a test name>']");
      expect(reply?.code).toBe(2);
    });
  });

  describe('as a report and not a member', () => {
    it('writes no file of the tree, whether its run is green or red', () => {
      expect([ran.report.green.code, ran.report.red.code]).toEqual([0, 1]);
      expect(git(ran.report.trees.green, 'status', '--porcelain')).toEqual([]);
      expect(git(ran.report.trees.mixed, 'status', '--porcelain')).toEqual([]);
    });

    it('raises no baseline, though more tests ran and passed than the baseline holds', () => {
      expect(ran.report.green.code).toBe(0);
      expect(baseline(ran.report.trees.green)).toEqual({ C2: { run: 1 } });
    });
  });
});

describe('gate, when a member and a test it runs start the text client', () => {
  describe('called with a home of the caller\'s', () => {
    it('runs C4 and the tests that start a client, adds no line to the usage.log of the caller\'s home, and writes nothing there but its report', () => {
      expect(memberLine(ran.client.homed, 'C4')).toContain('C4 load  pass  0 of 0 accepted · 1 of 1 fixtures refused as expected');
      expect(memberLine(ran.client.homed, 'C2')).toContain('C2 unit  pass  5 run');
      expect(held(ran.client.caller.home)).toEqual(['gate']);
      expect(held(join(ran.client.caller.home, 'gate'))).toEqual([expect.stringMatching(/^chunk-held\.\d+\.txt$/)]);
    });

    it('gives the clients a new folder of the temporary folder as their home, and removes it afterwards', () => {
      const home = readFileSync(join(ran.client.trees.homed, 'home.note'), 'utf8');
      expect(dirname(home)).toBe(ran.client.caller.temporary);
      expect(existsSync(home)).toBe(false);
    });

    it('leaves a test the home it names itself', () => {
      expect(readFileSync(join(ran.client.trees.homed, 'kept/usage.log'), 'utf8')).toMatch(/^help 0 \d+\n$/);
    });
  });

  describe('called with no THRESHOLD_HOME', () => {
    it('runs C4 and the tests that start a client, and writes nothing under the state folder', () => {
      expect(memberLine(ran.client.unhomed, 'C4')).toContain('1 of 1 fixtures refused');
      expect(memberLine(ran.client.unhomed, 'C2')).toContain('C2 unit  pass  5 run');
      expect(held(ran.client.caller.state)).toEqual([]);
    });

    it('names its report in the folder gate of the temporary folder, and the file is there', () => {
      const [, path = ''] = /^report: (\S+) · pid \d+ · /.exec(ran.client.unhomed.out[0] ?? '') ?? [];
      expect(path.startsWith(join(ran.client.caller.temporaryOfNoHome, 'gate', 'chunk-held.'))).toBe(true);
      expect(readFileSync(path, 'utf8').endsWith(`\nexit ${ran.client.unhomed.code}\n`)).toBe(true);
    });
  });

  describe('called as gate test over a test that starts a client', () => {
    it('runs the test, adds no line to the usage.log of the caller\'s home, and writes nothing there but its report', () => {
      expect(ran.client.homedTest.lines.at(-1)).toContain('0 red of 2 run · ');
      expect(held(ran.client.caller.homeOfTest)).toEqual(['gate']);
      expect(held(join(ran.client.caller.homeOfTest, 'gate'))).toEqual([expect.stringMatching(/^test\.\d+\.txt$/)]);
    });
  });
});

describe('gate, asked for something it does not do', () => {
  it.each(misuses.map((args, at) => [args, at] as const))('prints one usage line and exits 2, given %j', (_, at) => {
    expect(ran.misused[at]?.code).toBe(2);
    expect(ran.misused[at]?.lines).toHaveLength(1);
    expect(ran.misused[at]?.lines[0]).toContain('usage: gate');
  });

  it('names --serial in its usage line, for a chunk and for a phase', () => {
    expect(ran.misused[0]?.lines[0]).toContain('gate chunk <id> [--accept] [--serial]');
    expect(ran.misused[0]?.lines[0]).toContain('gate phase <phase> [--cold <home>] [--serial]');
  });
});
