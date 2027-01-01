import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, normalize, relative, resolve, sep } from 'node:path';
import { red } from '../gate/checks';
import { named as fileOf, scenarios } from '../gate/scenarios';
import { noReport, root, vitest, type Ran } from '../gate/tree';

/**
 * `bite` with no test name: which tests does this break turn red? The break is made in a copy of the tree, in a new
 * temporary folder, with the tree's packages linked: a copy of HEAD, or with `--uncommitted` of the working files as
 * they stand. The tests run there, as the copy's own, or with `--by` one command runs there in their place and its exit
 * code is the verdict, with the last lines of what it printed in a red run under the line that says so. Each `.scn`
 * among the paths after `--`, by its path from the tree's root, is played there by the copy's `threshold run`, as C3
 * plays it, and judged as C3 judges it: one that fails is red by each `FAIL` line the runner gave it, and counted
 * once, and the count line says how many of what ran were scenario files. A red test of Vitest is named with the first
 * line of what it said, as `gate test` names it. What is red in the copy without the break is named apart and not
 * counted. With `--breaks` the one copy takes each break of a JSON list in turn, alone, after one run with no break: a
 * first line says what each runs, each break's lines are written as its run ends, and the tests that no break turned
 * red are counted at the end, and named there with `--never-red`. With `-t` only the tests whose name holds its text run, in every run, as
 * `gate test` has it; the first run is then made with no break in the one-break form as well, and when it takes in no
 * test, one line says so, no break is made and the call fails. A process that a run leaves alive in the copy is stopped
 * as the run ends, and named. No file of the tree is written, nothing is recorded, and the copy is removed.
 */

interface Break {
  in: string;
  replace: string;
  with: string;
}

/**
 * One run of the check in the copy: the tests and the scenario files that ran, or the command; how many of them were
 * scenario files; what is red; whether Vitest wrote no report; and how Vitest exited.
 */
interface Checked {
  ran: string[];
  scenes: number;
  red: Map<string, string>;
  none: string | undefined;
  exit: number | null;
}

const lastLine = (text: string): string => text.trim().split('\n').at(-1) ?? '';
const firstLine = (text: string): string => text.split('\n')[0] ?? '';
/** The last lines of what a command printed in a red run — ten at most, none of them empty — each set in under the line that names the run. */
export const tail = (printed: string): string[] => printed.split('\n').filter((line) => line.trim() !== '').slice(-10).map((line) => `  ${line}`);

/** How many of what a run took in were scenario files, as a count line says it after `run`: nothing, where none was. */
const ofScenes = (count: number): string => (count === 0 ? '' : ` (${count} scenario file${count === 1 ? '' : 's'})`);

/**
 * Runs one command in `cwd` to its end: how it exited, and what it printed. It prints into a file of `folder` and into
 * no pipe, so a process it leaves alive does not hold this call still. Without `args` the command is a line for the shell.
 */
function heard(folder: string, cwd: string, command: string, args?: string[]): { exit: number | NodeJS.Signals | null; printed: string; error: Error | undefined } {
  const into = join(folder, 'printed.txt');
  const file = openSync(into, 'w');
  const { status, signal, error } = spawnSync(command, args ?? [], { shell: args === undefined, cwd, stdio: ['ignore', file, file] });
  closeSync(file);
  return { exit: status ?? signal, printed: readFileSync(into, 'utf8'), error };
}

/** The breaks a `--breaks` file holds. A file that is no list of breaks is a misuse, each entry that is no break named by its number. */
function listed(path: string, misuse: (why: string) => never): Break[] {
  const such = `${path} must hold a JSON list of { "in": "<file>", "replace": "<text>", "with": "<its replacement>" }`;
  let list: unknown;
  try {
    list = JSON.parse(readFileSync(resolve(path), 'utf8'));
  } catch (error) {
    misuse(`${such} · ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!Array.isArray(list) || list.length === 0) misuse(such);
  const isBreak = (entry: unknown): boolean => ['in', 'replace', 'with'].every((key) => typeof (entry as Record<string, unknown> | null)?.[key] === 'string');
  const faults = list.flatMap((entry: unknown, index) => (isBreak(entry) ? [] : [`break ${index + 1} is not one`]));
  if (faults.length > 0) misuse(`${such} · ${faults.join(' · ')}`);
  return list as Break[];
}

/**
 * Packs the tree into one archive: HEAD, or the working files — each tracked file as it is on disk and each untracked
 * file that is not ignored, without the deleted ones. Gives what went wrong, or nothing.
 */
function pack(working: boolean, archive: string): string | undefined {
  if (!working) {
    const head = spawnSync('git', ['archive', `--output=${archive}`, 'HEAD'], { cwd: root, encoding: 'utf8' });
    return head.status === 0 ? undefined : `git archive HEAD: ${lastLine(head.stderr)}`;
  }
  const listed = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
  if (listed.status !== 0) return `git ls-files: ${lastLine(listed.stderr)}`;
  const standing = [...new Set(listed.stdout.split('\0'))].filter((path) => path !== '' && lstatSync(join(root, path), { throwIfNoEntry: false }) !== undefined);
  const packed = spawnSync('tar', ['-cf', archive, '--null', '--no-recursion', '--files-from=-'], { cwd: root, input: standing.join('\0'), encoding: 'utf8' });
  return packed.status === 0 ? undefined : `tar: ${lastLine(packed.stderr)}`;
}

/** Links what one `node_modules` folder of the tree holds into the copy's: a package of the tree itself as the copy's own, any other as the tree's. */
function link(from: string, into: string, copy: string): void {
  mkdirSync(into);
  for (const name of readdirSync(from)) {
    if (name.startsWith('@')) link(join(from, name), join(into, name), copy);
    else if (!name.startsWith('.') || name === '.bin') {
      const inside = relative(root, realpathSync(join(from, name)));
      const own = inside.split(sep)[0] !== '..' && !inside.split(sep).includes('node_modules');
      symlinkSync(own ? join(copy, inside) : join(from, name), join(into, name));
    }
  }
}

/** What one run shows red, each with the line that names it: a failed test under its id, with what it said, and a file that did not load under its path. */
function reds(run: Ran): Map<string, string> {
  const lines = new Map<string, string>();
  for (const test of run.tests) if (test.status === 'failed') lines.set(test.id, red(test.id, run.said));
  for (const file of run.broken) lines.set(file.split(': ')[0] ?? file, `did not load: ${file}`);
  return lines;
}

/** The processes still alive that name `folder`, in their command line or as their working directory or a folder above it: each with its command line. */
function naming(folder: string): Map<number, string> {
  const found = new Map<number, string>();
  for (const pid of readdirSync('/proc').map(Number)) {
    if (!Number.isInteger(pid) || pid === process.pid) continue;
    try {
      const command = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ').trim();
      if (command.includes(folder) || `${readlinkSync(`/proc/${pid}/cwd`)}${sep}`.startsWith(`${folder}${sep}`)) found.set(pid, command);
    } catch {
      continue;
    }
  }
  return found;
}

/**
 * Stops every process that names `folder`, looking every 50 ms until none is left: SIGTERM when it is first seen,
 * SIGKILL once a second has gone by. Gives one line for each. One that is still there two seconds after that ends the call.
 */
export function stop(folder: string): string[] {
  const lines = new Map<number, string>();
  for (let round = 0; ; round += 1) {
    const left = naming(folder);
    if (left.size === 0) return [...lines.values()];
    if (round === 60) throw new Error(`still alive after SIGKILL, in ${folder}: pid ${[...left.keys()].join(', ')}`);
    for (const [pid, command] of left) {
      const signal = !lines.has(pid) ? 'SIGTERM' : round >= 20 ? 'SIGKILL' : 0;
      if (!lines.has(pid)) lines.set(pid, `stopped: pid ${pid} · ${command.slice(0, 80)}`);
      try {
        process.kill(pid, signal);
      } catch {
        continue;
      }
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  }
}

/**
 * A copy of the tree — HEAD, or the working files — unpacked in a new temporary folder, which is removed as the call
 * ends. A tree that has none to copy is a misuse.
 */
export function unpacked(working: boolean, misuse: (why: string) => never): { folder: string; copy: string } {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'bite-')));
  process.on('exit', () => rmSync(folder, { recursive: true, force: true }));
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(1));
  const [packed, copy] = [join(folder, 'tree.tar'), join(folder, 'tree')];
  mkdirSync(copy);
  const failed = pack(working, packed) ?? (spawnSync('tar', ['-xf', packed, '-C', copy]).status === 0 ? undefined : `tar could not unpack ${packed}`);
  if (failed !== undefined) misuse(`${root} has no ${working ? 'working files' : 'committed tree'} to copy · ${failed}`);
  return { folder, copy };
}

/**
 * Makes the copy the tree that tools run in: the tree's packages linked beside each path of `held` that has them in the
 * tree, and at its root; `GATE_ROOT` naming the copy; and its `bin` first on `PATH`.
 */
export function readied(copy: string, held: string[]): void {
  for (const path of ['', ...held]) {
    const packages = join(root, path, 'node_modules');
    if (existsSync(packages)) link(packages, join(copy, path, 'node_modules'), copy);
  }
  process.env.GATE_ROOT = copy;
  process.env.PATH = `${join(copy, 'bin')}${delimiter}${process.env.PATH ?? ''}`;
}

/**
 * The exit code: 0 when the break — with `--breaks`, every break — turned something red, 1 when one turned nothing red
 * or the text of `-t` is in the name of no test. `misuse` ends the call with 2.
 */
export function biteInCopy(args: string[], misuse: (why: string) => never): number {
  const said: { file?: string; from?: string; to?: string; by?: string; breaks?: string; named?: string } = {};
  const part = '-t needs a part of a test name';
  const given = new Set<string>();
  let only: string[] = [];
  let working = false;
  for (const words = [...args]; words.length > 0; ) {
    const word = words.shift() ?? '';
    given.add(word);
    if (word === '--in') said.file = words.shift();
    else if (word === '--replace') [said.from, said.to] = [words.shift(), words.shift()];
    else if (word === '--breaks') said.breaks = words.shift() ?? misuse('--breaks needs a file');
    else if (word === '--uncommitted') working = true;
    else if (word === '--by') said.by = words.shift() ?? misuse('--by needs a command');
    else if (word === '-t') said.named = words.shift() ?? misuse(part);
    else if (word === '--') only = words.splice(0);
    else if (word !== '--never-red') misuse(`with no test name, ${word} means nothing`);
  }
  const among = only.indexOf('-t');
  if (among !== -1) said.named = only.splice(among, 2)[1] ?? misuse(part);
  const { by, named } = said;
  const both = '--in and --replace are both needed';
  const many = said.breaks !== undefined;
  if (many && (given.has('--in') || given.has('--replace'))) misuse('neither --in nor --replace goes with --breaks: its file holds every break');
  const breaks = said.breaks === undefined ? [{ in: said.file ?? misuse(both), replace: said.from ?? misuse(both), with: said.to ?? misuse(both) }] : listed(said.breaks, misuse);
  if (given.has('--never-red') && (!many || by !== undefined)) misuse('--never-red goes with --breaks and its tests: it names each test that no break turned red');
  if (by !== undefined && only.length > 0) misuse('--by runs its command in place of the tests, so no test files go after --');
  if (by !== undefined && named !== undefined) misuse('-t goes with the tests, and --by runs its command in place of them');
  const copied = working ? 'working files' : 'committed tree';
  const made = `made in a copy${working ? ' of the working files' : ''} · nothing recorded`;

  const { folder, copy } = unpacked(working, misuse);
  const held = readdirSync(copy, { recursive: true, encoding: 'utf8' });
  const lost = only.find((file) => file.endsWith('.scn') && !held.includes(normalize(file)));
  if (lost !== undefined) misuse(`no file ${lost} in the ${copied}`);
  /** Where one break is made in the copy, with the text its file holds there — or why it cannot be made. */
  const place = (one: Break): (Break & { target: string; text: string }) | string => {
    const inside = relative(root, resolve(one.in));
    if (!held.includes(inside)) return `no file ${one.in} in the ${copied}`;
    const target = join(copy, inside);
    let text: string;
    try {
      text = readFileSync(target, 'utf8');
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    const found = text.split(one.replace).length - 1;
    if (found === 1 && one.replace !== one.with) return { ...one, target, text };
    return `"${one.replace}" must be in ${one.in}, as ${working ? 'it stands' : 'committed'}, exactly once and differ from its replacement; it is there ${found} times`;
  };
  const places = breaks.map(place);
  const faults = places.flatMap((one, index) => (typeof one === 'string' ? [`${many ? `break ${index + 1}: ` : ''}${one}`] : []));
  if (faults.length > 0) misuse(faults.join(' · '));
  const sound = places.filter((one) => typeof one !== 'string');

  readied(copy, held);
  /**
   * One run of the check in the copy: the command, by its exit code, or the tests of `files` and then its scenario
   * files, in one call of the copy's runner, which `scenarios` judges as it does for C3: a file is red by each failure
   * that names it, and every file by a failure that names none — the run printed no summary, or failed with no `FAIL`
   * line. As it ends, `first` is written, and under it one line for each process the run left alive, which is stopped.
   */
  const check = (files = only, first: string[] = []): Checked => {
    const ended = (): void => [...first, ...stop(folder)].forEach((line) => console.log(line));
    if (by !== undefined) {
      const { exit, printed } = heard(folder, copy, by);
      ended();
      return { ran: [by], scenes: 0, red: new Map(exit === 0 || exit === 3 ? [] : [[by, [`red: ${by} · exit ${exit}`, ...tail(printed)].join('\n')]]), none: undefined, exit: 0 };
    }
    const [scenes, specs] = [files.filter((file) => file.endsWith('.scn')), files.filter((file) => !file.endsWith('.scn'))];
    const run = scenes.length > 0 && specs.length === 0 ? undefined : (vitest(named, specs, copy) ?? misuse('node_modules/.bin/vitest did not start · pnpm install --frozen-lockfile'));
    const checked: Checked = {
      ran: (run?.tests ?? []).filter((test) => test.status !== 'skipped').map((test) => test.id),
      scenes: scenes.length,
      red: run === undefined ? new Map() : reds(run),
      none: run?.broken.find((entry) => entry.startsWith(noReport)),
      exit: run === undefined ? 0 : run.exit,
    };
    if (scenes.length > 0) {
      const { exit, printed, error } = heard(folder, copy, join(copy, 'bin/threshold'), ['run', ...scenes]);
      if (error !== undefined) misuse(`bin/threshold did not start · ${error.message}`);
      const { failures } = scenarios('C3', scenes, { lines: printed.split('\n').filter((line) => line !== ''), exit: typeof exit === 'number' ? exit : null });
      for (const file of scenes) {
        const said = failures.filter(({ what }) => [file, undefined].includes(fileOf(what, scenes)));
        if (said.length > 0) checked.red.set(file, said.map(({ what }) => `red: ${file} · ${what}`).join('\n'));
      }
      checked.ran.push(...scenes);
    }
    ended();
    return checked;
  };
  /** The run, if it ran anything: a call whose tests are none at all is a misuse. */
  const some = (run: Checked): Checked =>
    run.none === undefined && run.ran.length + run.red.size > 0 ? run : misuse(`no test ran${only.length === 0 ? '' : ` for ${only.join(' ')}`}${run.none === undefined ? '' : ` · ${run.none}`}`);
  /** With `-t`, whether a run made with no break shows that its text is in the name of no test: nothing was asserted, and one line says so. */
  const unmatched = (run: Checked): boolean => {
    if (named === undefined || run.none !== undefined || run.ran.length > 0) return false;
    console.log(`no test matched '${named}'${only.length === 0 ? '' : ` in ${only.join(' ')}`} · no break was applied · nothing recorded`);
    return true;
  };

  if (many) {
    /** What a run shows red: what it names — or, when it names nothing and Vitest still exited other than 0, the run itself. */
    const shown = ({ red, exit }: Checked): Map<string, string> =>
      red.size > 0 || exit === 0 ? red : new Map([['the run', `the run ended in an error: Vitest exited ${exit ?? 'on a signal'}, and its report names no red test`]]);
    console.log(`${sound.length} breaks · each runs ${by ?? (only.length > 0 ? only.join(' ') : 'every test')}${named === undefined ? '' : ` -t '${named}'`}`);
    const unbroken = check();
    if (unmatched(unbroken)) return 1;
    const whole = some(unbroken);
    const before = shown(whole);
    for (const key of before.keys()) console.log(`red without the break: ${key}`);
    const bitten = new Set<string>();
    let caught = 0;
    sound.forEach((one, index) => {
      writeFileSync(one.target, one.text.replace(one.replace, () => one.with));
      const run = check(only, [`break ${index + 1}: ${one.in} · ${firstLine(one.replace)} → ${firstLine(one.with)}`]);
      writeFileSync(one.target, one.text);
      const turned = [...shown(run)].filter(([key]) => !before.has(key));
      const count = (start: string): number => turned.filter(([, line]) => line.startsWith(start)).length;
      for (const [key, line] of turned) {
        bitten.add(key);
        console.log(line);
      }
      console.log(`${count('red: ')} red of ${run.ran.length} run${ofScenes(run.scenes)}${count('did not load: ') > 0 ? `, ${count('did not load: ')} did not load` : ''}`);
      if (turned.length > 0) caught += 1;
    });
    const never = by === undefined ? whole.ran.filter((id) => !before.has(id) && !bitten.has(id)) : undefined;
    if (given.has('--never-red')) for (const id of never ?? []) console.log(`never red: ${id}`);
    console.log(`${sound.length} breaks · ${caught} turned something red${never === undefined ? '' : ` · ${never.length} tests never red`} · ${made}`);
    return caught === sound.length ? 0 : 1;
  }

  const { target, text, replace, with: broken } = sound[0] ?? misuse(both);
  const unbroken = named === undefined ? undefined : check();
  if (unbroken !== undefined && unmatched(unbroken)) return 1;
  writeFileSync(target, text.replace(replace, () => broken));
  const { ran, scenes, red } = some(check());

  let whole = unbroken?.red ?? new Map<string, string>();
  if (unbroken === undefined && red.size > 0) {
    writeFileSync(target, text);
    whole = check([...new Set([...red.keys()].map((key) => key.split(' > ')[0] ?? key))]).red;
  }
  const turned = [...red].filter(([key]) => !whole.has(key)).map(([, line]) => line);
  const already = [...red.keys()].filter((key) => whole.has(key));
  for (const line of turned) console.log(line);
  for (const key of already) console.log(`red without the break: ${key}`);
  const unloaded = turned.filter((line) => line.startsWith('did not load: ')).length;
  const apart = `${unloaded > 0 ? `, ${unloaded} did not load` : ''}${already.length > 0 ? `, ${already.length} red without the break` : ''}`;
  console.log(`${turned.length - unloaded} red of ${ran.length} run${ofScenes(scenes)}${apart} · ${made}`);
  return turned.length > 0 ? 0 : 1;
}
