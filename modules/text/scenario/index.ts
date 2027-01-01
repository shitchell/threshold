import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigError, configure } from '../../server';
import { printable } from '../printable';
import { NotStarted, inOneProcess, throughProcesses, written } from './drivers';
import { differ } from './judge';
import { parse } from './parse';
import { play, type Driver, type Played } from './play';

/** How one scenario file is to be run. */
export interface How {
  /** The home its transcripts are written under, in `runs/`; `keep` leaves its server up for this home. */
  home: string;
  /** The path the file was named by: the command that plays it again names it so. Nothing for what was typed. */
  path?: string | undefined;
  /** What its transcripts are named by under `runs/`. */
  stem: string;
  /** A file marked `ws` is played through real processes as well, and must give the same transcript. */
  processes: boolean;
  /** Only a file marked `ws` is played: any other is skipped. */
  onlyWs?: boolean | undefined;
  /** Played once, through real processes, as far as the line `until`, on a server that is left up for the home. */
  keep?: { until: number } | undefined;
  /** Its transcript is printed above its other lines, and a file with no assertion is played to give one. */
  show?: boolean | undefined;
}

/** How one scenario file went. */
export interface Ran {
  verdict: 'ok' | 'FAIL' | 'skipped' | 'kept';
  /** The lines to print for it. */
  lines: string[];
  asserts: number;
  /** How many lines each of its commands printed. */
  printed: number[];
}

/**
 * Runs one scenario file, named `name` in what is printed: in one process, and then, where it is marked `ws`, through
 * real processes, whose transcript must be the same line for line. A file with no assertion fails, and is played only
 * to be shown. A play that failed gives one `FAIL` line for each line of the file that did not go as written, and
 * where it ended before the file did, one line that says how many lines were not played. Where it is shown, the
 * transcript of the last play made of it stands above its other lines. The play judges each line as it was sent; what
 * is printed of it here, and kept as its transcript, is `printable`.
 */
export async function runFile(name: string, text: string, how: How): Promise<Ran> {
  const none = { asserts: 0, printed: [] };
  /** The transcript to show: of the last play made, where the file is shown. */
  let shown: string[] = [];
  const said = (verdict: Ran['verdict'], lines: string[], counted: Pick<Ran, 'asserts' | 'printed'>): Ran => ({ verdict, lines: [...shown, ...lines].map(printable), ...counted });
  const named = (line: number | undefined, what: string): string => `FAIL ${name}${line === undefined ? '' : `:${line}`}      ${what}`;
  const fail = (line: number | undefined, what: string, more: string[] = [], counted: Pick<Ran, 'asserts' | 'printed'> = none): Ran => said('FAIL', [named(line, what), ...more], counted);
  const unasserted = 'it has no assertion: a file with none fails — add at least one under a command';

  const scenario = parse(text);
  if ('refused' in scenario) return fail(scenario.line, scenario.refused);
  if (how.onlyWs && !scenario.ws) return { verdict: 'skipped', lines: [`skip ${name}    it is not marked ws`], ...none };
  if (scenario.asserts === 0 && how.keep === undefined && !how.show) return fail(undefined, unasserted);
  try {
    configure({ settings: written(scenario) });
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    return fail(scenario.at.set, error.message.replace('threshold.config.ts sets', 'it sets'));
  }

  const transcript = (stem: string, played: Played): string => {
    mkdirSync(join(how.home, 'runs'), { recursive: true });
    const file = join(how.home, 'runs', `${stem}.txt`);
    writeFileSync(file, `${played.transcript.map(printable).join('\n')}\n`);
    if (how.show) shown = played.transcript;
    return file;
  };
  const again = (line: number) => (how.path === undefined ? 'save it as a file, and then threshold run --keep --until <line> <file>' : `threshold run --keep --until ${line} ${how.path}`);
  const counted = ({ asserts, printed }: Played) => ({ asserts, printed });
  /** A play in which a line did not go as written: each such line, how much of the file was not played, and the command that stands where the first of them is. */
  const failed = (played: Played, file: string, where = ''): Ran => {
    const { stopped } = played;
    const unplayed = stopped === undefined || stopped.left === 0 ? [] : [`     it stops at line ${stopped.line}: ${stopped.left} line${stopped.left === 1 ? ' after it was' : 's after it were'} not played`];
    const reproduce = `     transcript ${file} (${played.transcript.length} lines) · reproduce: ${again(played.failures[0]?.line ?? 1)}`;
    return said('FAIL', [...played.failures.map(({ line, what }) => named(line, `${where}${what}`)), ...unplayed, reproduce], counted(played));
  };

  /** Plays the scenario through what `make` gives, and ends that; or says why its server did not start. */
  const through = async <Made extends Driver>(make: () => Promise<Made>, until?: number): Promise<{ played: Played; driver: Made } | { unstarted: string }> => {
    let driver: Made;
    try {
      driver = await make();
    } catch (error) {
      if (!(error instanceof ConfigError || error instanceof NotStarted)) throw error;
      return { unstarted: error.message };
    }
    try {
      return { played: await play(scenario, driver, until), driver };
    } finally {
      await driver.end();
    }
  };

  if (how.keep !== undefined) {
    const kept = await through(() => throughProcesses(scenario, how.home, true), how.keep.until);
    if ('unstarted' in kept) return fail(scenario.at.games, kept.unstarted);
    const file = transcript(how.stem, kept.played);
    const up = `the server is up at ${kept.driver.url()} for this home, where the last line played left it: threshold do, look and inspect go on from here · threshold down stops it`;
    if (kept.played.failures.length > 0) {
      const ran = failed(kept.played, file);
      return { ...ran, lines: [...ran.lines, `     ${up}`] };
    }
    return said('kept', [`kept ${name}    ${kept.played.steps} steps · ${kept.played.asserts} asserts · ${up}`], counted(kept.played));
  }

  const one = await through(() => inOneProcess(scenario));
  if ('unstarted' in one) return fail(scenario.at.games, one.unstarted);
  const { played } = one;
  const file = transcript(how.stem, played);
  if (played.failures.length > 0) return failed(played, file);
  if (scenario.asserts === 0) return fail(undefined, unasserted, [], counted(played));
  const ok = `ok   ${name}    ${played.steps} steps · ${played.asserts} asserts`;
  if (!scenario.ws || !how.processes) return said('ok', [ok], counted(played));

  const home = mkdtempSync(join(tmpdir(), 'threshold-run-ws-'));
  try {
    const two = await through(() => throughProcesses(scenario, home, false));
    if ('unstarted' in two) return fail(undefined, `through real processes the server did not start: ${two.unstarted}`, [], counted(played));
    const real = two.played;
    const realFile = transcript(`${how.stem}.ws`, real);
    if (real.failures.length > 0) return failed(real, realFile, 'through real processes: ');
    const at = differ(real.transcript, played.transcript);
    if (at === undefined) return said('ok', [`${ok} · the same transcript through real processes`], counted(played));
    const line = real.from[at] ?? played.from[at] ?? 1;
    return fail(
      line,
      `through real processes the transcript differs at its line ${at + 1}: ${JSON.stringify(real.transcript[at] ?? '')} · in one process: ${JSON.stringify(played.transcript[at] ?? '')}`,
      [`     transcripts ${realFile} · ${file} · reproduce: ${again(line)}`],
      counted(played),
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}
