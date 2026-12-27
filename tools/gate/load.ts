import { basename, dirname } from 'node:path';
import type { Failure, Result } from './checks';

/** One call of `threshold check` over some folders: the line it printed for each, in their order, and its exit status. */
export interface Checked {
  folders: string[];
  lines: string[];
  exit: number | null;
}

/**
 * C4: every Game's folder is accepted, every fixture's folder is refused with the code its parent folder is named
 * after, and some folder was checked. A call's exit status counts beside its lines: 0 over the Games, 1 over the fixtures.
 */
export function load(games: Checked, fixtures: Checked): Result {
  const failures: Failure[] = [];
  const rerun = (folder: string): string => `threshold check ${folder}`;
  const printed = (line: string | undefined): string => line ?? 'it got no line';

  const accepted = games.folders.filter((folder, at) => games.lines[at]?.startsWith(`${basename(folder)} · ACCEPTED · `) === true);
  for (const [at, folder] of games.folders.entries()) {
    if (!accepted.includes(folder)) failures.push({ what: `${folder} is not accepted: ${printed(games.lines[at])}`, rerun: rerun(folder) });
  }
  const refused = fixtures.folders.filter((folder, at) => fixtures.lines[at]?.startsWith(`${basename(folder)} · REFUSED ${basename(dirname(folder))} · `) === true);
  for (const [at, folder] of fixtures.folders.entries()) {
    if (!refused.includes(folder)) failures.push({ what: `${folder} is not refused as ${basename(dirname(folder))}: ${printed(fixtures.lines[at])}`, rerun: rerun(folder) });
  }

  // Lines that all read well are not the verdict by themselves: the call must have ended as they say.
  for (const [run, held, exit, what] of [[games, accepted, 0, 'the Games'], [fixtures, refused, 1, 'the fixtures']] as const) {
    if (run.folders.length > 0 && held.length === run.folders.length && run.exit !== exit) failures.push({ what: `threshold check over ${what} exited ${run.exit}, not ${exit}`, rerun: rerun(run.folders.join(' ')) });
  }
  if (games.folders.length + fixtures.folders.length === 0) failures.push({ what: 'no folder was checked', rerun: 'threshold check' });

  return {
    state: failures.length === 0 ? 'pass' : 'fail',
    detail: `${accepted.length} of ${games.folders.length} accepted · ${refused.length} of ${fixtures.folders.length} fixtures refused as expected`,
    failures,
  };
}
