/** The rules of the gate that need no tree: each takes what was read or run and gives a member's result. */

export type State = 'pass' | 'fail' | `skipped-${string}`;

export interface Failure {
  what: string;
  /** The command that reruns it. */
  rerun: string;
}

export interface Result {
  state: State;
  /** The member's numbers, against its thresholds. */
  detail: string;
  failures: Failure[];
  /** Set where every failure is printed under the member's line, and not the first three. */
  every?: true;
}

export type Status = 'passed' | 'failed' | 'skipped';

/** One Vitest run. A test id is `<file> > <each describe> > <test>`, the file given from the root of the tree. */
export interface TestRun {
  /** Every test of the report. Two tests can share an id: the cases of `it.each` under one title do. */
  tests: { id: string; status: Status }[];
  /** The files that could not be loaded, each with its reason. */
  broken: string[];
  /** Vitest's own exit status; nothing when a signal ended it. */
  exit: number | null;
}

export interface Entry {
  line: string;
  ids: string[];
}

const names: Record<string, string> = {
  C1: 'types',
  C2: 'unit',
  C3: 'scenarios',
  C4: 'load',
  C5: 'proof',
  P1: 'whole tree',
  P2: 'acceptance',
  P3: 'real processes',
  P4: 'cold play',
};

const count = <T>(items: Iterable<T>, wanted: (item: T) => boolean): number => [...items].filter(wanted).length;

/** The command that reruns one Vitest test. */
const rerunTest = (id: string): string => {
  const [file, ...titles] = id.split(' > ');
  return `pnpm vitest run ${file} -t "${titles.join(' ')}"`;
};

/** An acceptance list: each paragraph is one line of the plan, then the ids of the tests that prove it. `#` starts a note. */
export function readList(text: string): Entry[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.split('\n').map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('#')))
    .flatMap(([line, ...ids]) => (line === undefined ? [] : [{ line, ids }]));
}

/** C5, and P2: every line names at least one test, and every test of each id ran and passed in this run. */
export function proof(list: string, entries: Entry[], run: TestRun): Result {
  const failures: Failure[] = [];
  let held = 0;
  for (const { line, ids } of entries) {
    const before = failures.length;
    const short = line.length > 60 ? `${line.slice(0, 60)}…` : line;
    if (ids.length === 0) failures.push({ what: `"${short}" names no test`, rerun: `add a test id under the line in tests/acceptance/${list}` });
    for (const id of ids) {
      const statuses = run.tests.filter((test) => test.id === id).map((test) => test.status);
      if (statuses.length === 0) failures.push({ what: `${id} is not a test that ran`, rerun: `pnpm vitest run ${id.split(' > ')[0]}` });
      else if (statuses.includes('failed')) failures.push({ what: `${id} failed`, rerun: rerunTest(id) });
      else if (statuses.includes('skipped')) failures.push({ what: `${id} was skipped`, rerun: rerunTest(id) });
    }
    if (failures.length === before) held += 1;
  }
  if (entries.length === 0) failures.push({ what: `${list} has no lines`, rerun: `write tests/acceptance/${list}` });
  return { state: failures.length === 0 ? 'pass' : 'fail', detail: `${held} of ${entries.length} lines of ${list} have a passing test`, failures };
}

/** The test ids that `.ai/gate-exceptions.md` names for one member. */
export function excepted(text: string, member: string): string[] {
  return text.split('\n').flatMap((line) => {
    const entry = /^- member: (\S+) · test: (.+?) · claim: /.exec(line);
    return entry !== null && entry[1] === member && entry[2] !== undefined ? [entry[2]] : [];
  });
}

/** How a file that could not be loaded is named. */
const notLoaded = (file: string): string => `not loaded: ${file}`;

/** How a failed test is named with what it said: by `gate test`, by C2 asked for alone, and by `bite` for a test that a break turns red. */
export const red = (id: string, said: ReadonlyMap<string, string>): string => `red: ${id} · ${said.get(id) ?? ''}`;

/** What a run that ended in an error says when its report names nothing red: a run is red whenever Vitest did not exit 0. */
const unexplained = (run: TestRun): string[] =>
  run.exit !== 0 && run.broken.length === 0 && !run.tests.some((test) => test.status === 'failed')
    ? [`Vitest exited ${run.exit ?? 'on a signal'}, and its report names no failed test`]
    : [];

/**
 * C2: Vitest exited 0, none failed, some ran, no fewer ran than the baseline, and the skipped tests are exactly the
 * excepted ones. Given what each failed test said, it names a failed test as `gate test` prints it, with that.
 */
export function unit(run: TestRun, baseline: number, exceptions: string[], said?: ReadonlyMap<string, string>): Result {
  const ids = (status: Status): string[] => run.tests.filter((test) => test.status === status).map((test) => test.id);
  const [failed, skipped] = [ids('failed'), ids('skipped')];
  const ranCount = run.tests.length - skipped.length;
  const failures: Failure[] = [
    ...unexplained(run).map((what) => ({ what, rerun: 'pnpm test' })),
    ...failed.map((id) => ({ what: said === undefined ? id : red(id, said), rerun: rerunTest(id) })),
    ...run.broken.map((file) => ({ what: notLoaded(file), rerun: `pnpm vitest run ${file.split(':')[0]}` })),
    ...skipped.filter((id) => !exceptions.includes(id)).map((id) => ({ what: `skipped, and no exception names it: ${id}`, rerun: rerunTest(id) })),
    ...exceptions.filter((id) => !skipped.includes(id)).map((id) => ({ what: `an exception names it, and it was not skipped: ${id}`, rerun: 'remove its entry from .ai/gate-exceptions.md' })),
  ];
  if (ranCount === 0) failures.push({ what: 'no test ran', rerun: 'pnpm test' });
  else if (ranCount < baseline) failures.push({ what: `${ranCount} ran, fewer than the baseline of ${baseline}`, rerun: 'pnpm test' });
  return {
    state: failures.length === 0 ? 'pass' : 'fail',
    detail: `${ranCount} run (baseline ${baseline}) · ${failed.length + run.broken.length} failed · ${skipped.length} skipped`,
    failures,
  };
}

/**
 * `gate test`, a report that no member reads: one line for each red test with what it said, one for each file that
 * was not loaded, one when Vitest ended in an error its report does not name, and then the count. It exits 0 when a
 * test ran, nothing is red and Vitest exited 0, and 1 otherwise.
 */
export function tested(run: TestRun, said: ReadonlyMap<string, string>, seconds: number): { lines: string[]; exit: 0 | 1 } {
  const failed = run.tests.filter((test) => test.status === 'failed');
  const ranCount = count(run.tests, (test) => test.status !== 'skipped');
  const lines = [...failed.map(({ id }) => red(id, said)), ...run.broken.map(notLoaded), ...unexplained(run)];
  return {
    lines: [...lines, `${failed.length} red of ${ranCount} run · ${seconds.toFixed(1)} s`],
    exit: ranCount > 0 && lines.length === 0 && run.exit === 0 ? 0 : 1,
  };
}

/**
 * Whether a member can run. `none`: it has no subject yet — the subjects file switches it off, or it is P4, whose
 * checker is a file a later chunk adds. `unbuilt`: it was switched on and no file checks it, which is a failure.
 */
export function subject(id: string, subjects: Record<string, boolean>, hasFile: boolean): 'none' | 'ready' | 'unbuilt' {
  if (subjects[id] === false || (id === 'P4' && !hasFile)) return 'none';
  return hasFile ? 'ready' : 'unbuilt';
}

/** P1: C1–C4 on the whole tree. It passes when every member that has a subject passes; any other state fails it. */
export function whole(members: [id: string, result: Result][]): Result {
  const stopped = members.filter(([, result]) => result.state !== 'pass' && result.state !== 'skipped-no-subject');
  return {
    state: stopped.length === 0 ? 'pass' : 'fail',
    detail: members.map(([id, result]) => `${id} ${result.state}`).join(' · '),
    failures: stopped.flatMap(([id, result]) => (result.failures.length > 0 ? result.failures : [{ what: `${id} ${result.state}: ${result.detail}`, rerun: 'gate chunk <id>' }])),
  };
}

/** The aggregate: 0 all passed · 1 something failed · 3 something was skipped and nothing failed. */
export function verdict(results: Result[]): { word: 'pass' | 'FAIL' | 'skipped'; exit: 0 | 1 | 3; failed: number; skipped: number } {
  const failed = count(results, (result) => result.state === 'fail');
  const skipped = count(results, (result) => result.state.startsWith('skipped-'));
  if (failed > 0) return { word: 'FAIL', exit: 1, failed, skipped };
  return skipped > 0 ? { word: 'skipped', exit: 3, failed, skipped } : { word: 'pass', exit: 0, failed, skipped };
}

/**
 * A member's line — ending in the seconds it ran for, where it ran — then its failures, each with the command that
 * reruns it: at most three of them, or every one where the result asks for that.
 */
export function report(id: string, result: Result, seconds?: number): string[] {
  const took = seconds === undefined ? '' : ` · ${seconds.toFixed(1)} s`;
  const line = `${id} ${names[id]}  ${result.state === 'fail' ? 'FAIL' : result.state}  ${result.detail}${took}`;
  return [line, ...result.failures.slice(0, result.every ? undefined : 3).map((failure) => `   → ${failure.what}   rerun: ${failure.rerun}`)];
}
