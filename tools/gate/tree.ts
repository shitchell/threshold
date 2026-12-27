import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { proof, readList, type Result, type Status, type TestRun } from './checks';

/** The tree the tools look at: the checkout they were started from, or the one `GATE_ROOT` names. */
export const root = realpathSync(process.env.GATE_ROOT ?? fileURLToPath(new URL('../..', import.meta.url)));

export const at = (...path: string[]): string => join(root, ...path);

/**
 * Names a new folder as `THRESHOLD_HOME` for this process, and so for every process it starts from here on: a text
 * client, a server, a Vitest run and the clients its tests start. None of them then keeps its profiles or its usage
 * log in the home of whoever called the tool. It gives what removes the folder again.
 */
export function ownHome(): () => void {
  const home = mkdtempSync(join(tmpdir(), 'gate-home-'));
  process.env.THRESHOLD_HOME = home;
  return () => rmSync(home, { recursive: true, force: true });
}

/** A file of the tree, or nothing when it is not there. */
export const read = (path: string): string | undefined => (existsSync(at(path)) ? readFileSync(at(path), 'utf8') : undefined);

interface Report {
  testResults: {
    name: string;
    status: string;
    message: string;
    assertionResults: { ancestorTitles: string[]; title: string; status: string; failureMessages?: string[] }[];
  }[];
}

/** A Vitest run, with the first line of what each failed test said. */
export type Ran = TestRun & { said: Map<string, string> };

const firstLine = (message: string | undefined): string =>
  (message ?? '').split('\n')[0]?.replace(/^\w+: /, '').replace(/ \/\/ Object\.is equality$/, '') ?? '';

/** What a run's `broken` begins with when Vitest ended without a report: it found no test file, or it did not get that far. */
export const noReport = 'vitest wrote no report';

/**
 * Runs Vitest over the tree, or over the copy of it at `tree` — only the tests whose name holds `named`, when it is
 * given, and only the test files whose path holds one of `files`, when there are any. Nothing, if Vitest did not start.
 */
export function vitest(named?: string, files: string[] = [], tree = root): Ran | undefined {
  const folder = mkdtempSync(join(tmpdir(), 'gate-run-'));
  const out = join(folder, 'report.json');
  const filter = named === undefined ? [] : ['-t', named.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')];
  const ran = spawnSync(at('node_modules/.bin/vitest'), ['run', '--root', tree, '--reporter=json', `--outputFile=${out}`, ...filter, ...files], { cwd: tree, stdio: 'ignore' });
  const report = existsSync(out) ? (JSON.parse(readFileSync(out, 'utf8')) as Report) : undefined;
  rmSync(folder, { recursive: true });
  if (ran.error !== undefined) return undefined;
  const run: Ran = { tests: [], broken: [], exit: ran.status, said: new Map() };
  if (report === undefined) return { ...run, broken: [`${noReport} (exit ${ran.status})`] };
  for (const file of report.testResults) {
    const path = relative(tree, file.name);
    for (const test of file.assertionResults) {
      const id = [path, ...test.ancestorTitles, test.title].join(' > ');
      const status: Status = test.status === 'passed' || test.status === 'failed' ? test.status : 'skipped';
      run.tests.push({ id, status });
      if (status === 'failed') run.said.set(id, firstLine(test.failureMessages?.[0]));
    }
    if (file.status === 'failed' && !file.assertionResults.some((test) => test.status === 'failed')) run.broken.push(`${path}: ${firstLine(file.message)}`);
  }
  return run;
}

let whole: { run: Ran | undefined } | undefined;

/** The run of every test of the tree, made once for all the members that read it. */
export function tests(): Ran | undefined {
  whole ??= { run: vitest() };
  return whole.run;
}

export const noVitest: Result = { state: 'skipped-no-vitest', detail: 'node_modules/.bin/vitest did not start · pnpm install --frozen-lockfile', failures: [] };

/** What one acceptance list proves: each of its lines names tests that ran and passed in this run. */
export function listed(list: string): Result {
  const run = tests();
  return run === undefined ? noVitest : proof(list, readList(read(`tests/acceptance/${list}`) ?? ''), run);
}
