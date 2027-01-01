import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Failure, Result } from './checks';

/**
 * Every scenario file of a tree, by its path from the root: each `.scn` under `tests/scenarios/` and under the
 * `tests/` of each Game. The files that must fail, under `tests/fixtures/scn/`, are not among them.
 */
export function scenarioFiles(root: string): string[] {
  const games = existsSync(join(root, 'games')) ? readdirSync(join(root, 'games'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => join('games', entry.name, 'tests')) : [];
  return ['tests/scenarios', ...games.sort()]
    .filter((folder) => existsSync(join(root, folder)))
    .flatMap((folder) =>
      readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.scn'))
        .sort()
        .map((file) => join(folder, file)),
    );
}

/** The name a `FAIL` line of the runner gives its file, with a line number after it or with none. */
const nameIn = (line: string): string | undefined => /^FAIL ([^\s:]+)/.exec(line)?.[1];

/** The file among `files` that a `FAIL` line of the runner names: by its base name, which is all the runner prints of it. */
export function named(line: string, files: string[]): string | undefined {
  const name = nameIn(line);
  return files.find((file) => basename(file) === name);
}

/** One call of `threshold run` over the scenario files: what it printed, and its exit status. */
export interface Played {
  lines: string[];
  exit: number | null;
}

/**
 * C3 and P3, from what `threshold run` printed over the scenario files — for P3, `threshold run --ws`, which plays only
 * the files marked `ws` and skips the others. C3: it exited 0, files > 0, none failed and none was skipped. P3: it
 * exited 0, a file passed through real processes, and none failed. Each `FAIL` line is a failure, and a file has one
 * for each of its lines that failed: the first of each file stands before the further lines of any, so that the few
 * failures a member prints name as many files.
 */
export function scenarios(member: 'C3' | 'P3', files: string[], played: Played | undefined): Result {
  const command = `threshold run ${member === 'P3' ? '--ws ' : ''}${files.join(' ')}`;
  if (files.length === 0 || played === undefined) {
    return { state: 'fail', detail: '0 files', failures: [{ what: 'no .scn file under tests/scenarios/ or games/*/tests/', rerun: 'threshold run tests/scenarios/' }] };
  }
  const [, ran, passed, failed, skipped] = played.lines.map((line) => /^(\d+) files? · (\d+) passed · (\d+) failed · (\d+) skipped/.exec(line)).find((found) => found !== null) ?? [];
  if (ran === undefined) {
    return { state: 'fail', detail: 'no summary', failures: [{ what: `threshold run printed no summary: ${played.lines.at(-1) ?? `nothing (exit ${played.exit})`}`, rerun: command }] };
  }

  const fails = played.lines.filter((line) => line.startsWith('FAIL '));
  const first = fails.map((line, at) => fails.findIndex((each) => nameIn(each) === nameIn(line)) === at);
  const failures: Failure[] = [...fails.filter((_line, at) => first[at]), ...fails.filter((_line, at) => !first[at])].map((what) => ({ what, rerun: `threshold run ${named(what, files) ?? files.join(' ')}` }));
  if (member === 'C3' && skipped !== '0') failures.push({ what: `${skipped} skipped, and every file is to be played`, rerun: command });
  if (member === 'P3' && passed === '0' && failed === '0') failures.push({ what: 'no scenario file is marked ws', rerun: command });
  if (failures.length === 0 && played.exit !== 0) failures.push({ what: `threshold run exited ${played.exit ?? 'on a signal'}`, rerun: command });
  return {
    state: failures.length === 0 ? 'pass' : 'fail',
    detail: member === 'C3' ? `${ran} files · ${failed} failed · ${skipped} skipped` : `${passed} files through real processes · ${failed} failed`,
    failures,
  };
}
