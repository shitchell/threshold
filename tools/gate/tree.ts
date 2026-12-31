import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from './bound';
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

/** A Vitest run, with the first line of what each failed test said, and the count of the test files of its report. */
export type Ran = TestRun & { said: Map<string, string>; files: number };

const firstLine = (message: string | undefined): string =>
  (message ?? '').split('\n')[0]?.replace(/^\w+: /, '').replace(/ \/\/ Object\.is equality$/, '') ?? '';

/** What a run's `broken` begins with when Vitest ended without a report: it found no test file, or it did not get that far. */
export const noReport = 'vitest wrote no report';

/**
 * One Vitest run to make: what Vitest is started with — the flags `how` last, after the files — and what its report
 * says once it has ended — nothing, if it did not start.
 */
function asked(named: string | undefined, files: string[], tree: string, how: string[] = []): { args: string[]; ended: (started: { exit: number | null } | undefined) => Ran | undefined } {
  const folder = mkdtempSync(join(tmpdir(), 'gate-run-'));
  const out = join(folder, 'report.json');
  const filter = named === undefined ? [] : ['-t', named.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')];
  const ended = (started: { exit: number | null } | undefined): Ran | undefined => {
    const report = existsSync(out) ? (JSON.parse(readFileSync(out, 'utf8')) as Report) : undefined;
    rmSync(folder, { recursive: true });
    if (started === undefined) return undefined;
    const run: Ran = { tests: [], broken: [], exit: started.exit, said: new Map(), files: report?.testResults.length ?? 0 };
    if (report === undefined) return { ...run, broken: [`${noReport} (exit ${started.exit})`] };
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
  };
  return { args: ['run', '--root', tree, '--reporter=json', `--outputFile=${out}`, ...filter, ...files, ...how], ended };
}

/**
 * Runs Vitest over the tree, or over the copy of it at `tree` — only the tests whose name holds `named`, when it is
 * given, and only the test files whose path holds one of `files`, when there are any. Nothing, if Vitest did not start.
 */
export function vitest(named?: string, files: string[] = [], tree = root): Ran | undefined {
  const { args, ended } = asked(named, files, tree);
  const started = spawnSync(at('node_modules/.bin/vitest'), args, { cwd: tree, stdio: 'ignore' });
  return ended(started.error === undefined ? { exit: started.status } : undefined);
}

/**
 * Runs a program of the tree to its end without holding this process still, so that members run beside one another.
 * It carries the mark of the member that runs it. What it gave: its exit status — nothing when a signal ended it — and
 * what it printed. Nothing at all, if it did not start.
 */
export function ran(program: string, args: string[]): Promise<{ status: number | null; stdout: string; stderr: string } | undefined> {
  return new Promise((resolve) => {
    const child = spawn(at(program), args, { cwd: root, env: marked(), stdio: ['ignore', 'pipe', 'pipe'] });
    let [stdout, stderr] = ['', ''];
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
    child.on('error', () => resolve(undefined));
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

/**
 * One Vitest run over the tree, made without holding this process still: of the test files whose path holds one of
 * `files`, or of every test, under the flags `how`.
 */
function runOf(files: string[], how: string[] = []): Promise<Ran | undefined> {
  const { args, ended } = asked(undefined, files, root, how);
  return ran('node_modules/.bin/vitest', args).then((started) => ended(started && { exit: started.status }));
}

/** The folder of the test files that start real processes and hold each to a time in seconds. */
const timed = 'tests/processes';

/**
 * Every test of the tree. Where the tree has the folder `tests/processes`, that is two runs, one after the other:
 * first every test file outside it, side by side as Vitest runs them, and then its files, one at a time. So a test
 * that holds a real process to a time never waits for a processor that another test file has — the bound it holds
 * the process to is the one it holds it to alone. The two reports count as one run, which is red where either is.
 * A part that finds no test file wrote no report, as a tree with no test file writes none.
 */
async function every(): Promise<Ran | undefined> {
  if (!existsSync(at(timed))) return runOf([]);
  const beside = await runOf([], ['--exclude', `${timed}/**`]);
  const alone = await runOf([at(timed)], ['--no-file-parallelism']);
  if (beside === undefined || alone === undefined) return undefined;
  return {
    tests: [...beside.tests, ...alone.tests],
    broken: [...beside.broken, ...alone.broken],
    exit: beside.exit === 0 ? alone.exit : beside.exit,
    said: new Map([...beside.said, ...alone.said]),
    files: beside.files + alone.files,
  };
}

let whole: Promise<Ran | undefined> | undefined;

/** The run of every test of the tree, made once for all the members that read it. */
export function tests(): Promise<Ran | undefined> {
  return (whole ??= every());
}

/**
 * A run over the test files that the ids name, and over no other. An id names a file only where that is a file of the
 * tree, and no run is made where none does: Vitest, given no file, runs them all.
 */
async function testsOf(ids: string[]): Promise<Ran | undefined> {
  const files = [...new Set(ids.map((id) => at(id.split(' > ')[0] ?? '')))].filter((file) => statSync(file, { throwIfNoEntry: false })?.isFile());
  return files.length === 0 ? { tests: [], broken: [], exit: 0, said: new Map(), files: 0 } : runOf(files);
}

export const noVitest: Result = { state: 'skipped-no-vitest', detail: 'node_modules/.bin/vitest did not start · pnpm install --frozen-lockfile', failures: [] };

/**
 * What acceptance lists prove: each line of each names tests that ran and passed. The run is that of every test of
 * the tree. `alone`, it is one of the lists' own, over the test files their ids name, and the numbers end in how many
 * test files it ran; each line is judged by it as by the other.
 */
export async function listed(lists: string[], alone?: true): Promise<Result> {
  const entries = lists.map((list) => ({ list, lines: readList(read(`tests/acceptance/${list}`) ?? '') }));
  const run = await (alone ? testsOf(entries.flatMap(({ lines }) => lines.flatMap(({ ids }) => ids))) : tests());
  const proofs = entries.map(({ list, lines }) => (run === undefined ? noVitest : proof(list, lines, run)));
  return {
    state: proofs.find((each) => each.state !== 'pass')?.state ?? 'pass',
    detail: [...proofs.map((each) => each.detail), ...(alone && run ? [`${run.files} test files run`] : [])].join(' · '),
    failures: proofs.flatMap((each) => each.failures),
  };
}
