import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { below, call, committedTree, emptyFolder, removeFolders, type Printed } from './scratch';

/**
 * A test file that says, for as long as its one test runs, that it is running: a file called `name` in the folder
 * `RUNNING` names. Its test lasts `ms`. A file that must run `alone` then fails if another file said so meanwhile.
 */
const file = (name: string, ms: number, alone: boolean): string => `import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('${alone ? 'runs while no other test file does' : 'runs'}', async () => {
  const folder = process.env.RUNNING ?? '';
  writeFileSync(join(folder, '${name}'), '');
  await new Promise((resume) => setTimeout(resume, ${ms}));
  const beside = readdirSync(folder).filter((each) => each !== '${name}');
  rmSync(join(folder, '${name}'));
  expect(${alone ? 'beside' : '[]'}).toEqual([]);
});
`;

/**
 * A tree with two test files under `tests/processes`, each of which fails if another test file runs while it does,
 * and two test files elsewhere that run for longer than a process is given to start. Each call has a folder of its own
 * in which its test files say that they are running.
 */
function timedTree(): { gate: (...args: string[]) => Promise<Printed> } {
  const root = committedTree({
    'package.json': '{ "private": true, "type": "module" }\n',
    'vitest.config.ts': "import { defineConfig } from 'vitest/config';\n\nexport default defineConfig({ test: { include: ['src/**/*.spec.ts', 'tests/**/*.test.ts'] } });\n",
    'src/long.spec.ts': file('long', 4000, false),
    'tests/slow.test.ts': file('slow', 4000, false),
    'tests/processes/one.test.ts': file('one', 1000, true),
    'tests/processes/two.test.ts': file('two', 1000, true),
  });
  return { gate: (...args) => call('gate', args, { root, env: { RUNNING: emptyFolder() } }) };
}

afterAll(removeFolders);

describe('the test files under tests/processes, which hold a real process to a time, in the run of every test that a gate makes', () => {
  it('run one at a time and beside no other test file: C2 passes over a tree whose two such files each fail if another test file runs meanwhile, asked for alone and in gate chunk', async () => {
    const { gate } = timedTree();
    const [alone, chunk] = await Promise.all([gate('member', 'C2').then(below), gate('chunk', 'held')]);
    expect(alone.out[0]).toContain('C2 unit  pass  7 run (baseline 1) · 0 failed · 0 skipped');
    expect(alone.code).toBe(0);
    expect(chunk.out.find((line) => line.startsWith('C2 '))).toContain('C2 unit  pass  7 run (baseline 1) · 0 failed · 0 skipped');
    expect(chunk.out.find((line) => line.startsWith('C5 '))).toContain('C5 proof  pass  2 of 2 lines of held.list have a passing test');
    expect(chunk.out.at(-1)).toContain('gate chunk held: skipped · 0 of 5 failed');
  }, 180_000);

  it('are still run, and a red one is still red: a tree whose file under tests/processes fails gives the FAIL line of C2 with that test under it, and exit 1', async () => {
    const root = committedTree({
      'package.json': '{ "private": true, "type": "module" }\n',
      'vitest.config.ts': "import { defineConfig } from 'vitest/config';\n\nexport default defineConfig({ test: { include: ['src/**/*.spec.ts', 'tests/**/*.test.ts'] } });\n",
      'tests/processes/red.test.ts': "import { expect, it } from 'vitest';\n\nit('is five', () => {\n  expect(4).toBe(5);\n});\n",
    });
    const C2 = await call('gate', ['member', 'C2'], { root }).then(below);
    expect(C2.out[0]).toContain('C2 unit  FAIL  4 run (baseline 1) · 1 failed · 0 skipped');
    expect(C2.out[1]).toContain('red: tests/processes/red.test.ts > is five · expected 4 to be 5');
    expect(C2.code).toBe(1);
  }, 120_000);

  it.each([
    ['the run over tests/processes, the second of the two', 'tests/processes/stray.test.ts', 'src/fine.spec.ts'],
    ['the run over every other test file, the first of the two', 'src/stray.spec.ts', 'tests/processes/fine.test.ts'],
  ])('fail the run where %s ends in an error after its tests passed: the FAIL line of C2 with no failed test, how Vitest exited under it, and exit 1', async (_, stray, fine) => {
    const test = (title: string, body: string): string => `import { expect, it } from 'vitest';\n\nit('${title}', () => {\n${body}  expect(1 + 1).toBe(2);\n});\n`;
    const root = committedTree({
      'package.json': '{ "private": true, "type": "module" }\n',
      'vitest.config.ts': "import { defineConfig } from 'vitest/config';\n\nexport default defineConfig({ test: { include: ['src/**/*.spec.ts', 'tests/**/*.test.ts'] } });\n",
      [stray]: test('passes, and leaves a rejection nobody handles', "  void Promise.reject(new Error('nobody handles this'));\n"),
      [fine]: test('passes', ''),
    });
    const C2 = await call('gate', ['member', 'C2'], { root }).then(below);
    expect(C2.out[0]).toContain('C2 unit  FAIL  5 run (baseline 1) · 0 failed · 0 skipped');
    expect(C2.out.slice(1)).toEqual(['   → Vitest exited 1, and its report names no failed test   rerun: pnpm test']);
    expect(C2.code).toBe(1);
  }, 120_000);

  it('fail the run where the folder holds no test file, as a tree with no test file fails it: nothing is passed over in silence', async () => {
    const root = committedTree({
      'package.json': '{ "private": true, "type": "module" }\n',
      'tests/processes/notes.md': 'no test file\n',
    });
    const C2 = await call('gate', ['member', 'C2'], { root }).then(below);
    expect(C2.out[0]).toContain('C2 unit  FAIL  3 run (baseline 1) · 1 failed · 0 skipped');
    expect(C2.out[1]).toContain('vitest wrote no report');
    expect(C2.code).toBe(1);
  }, 120_000);
});
