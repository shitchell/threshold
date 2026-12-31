import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { scenarios } from '../gate/scenarios';
import { noReport, root, vitest } from '../gate/tree';
import { readied, stop, unpacked } from './copy';

/**
 * `bite --with`: what do these test files say in a copy of the committed tree that holds files of the caller's own?
 * Each path after `--with` is a file or a folder, read from the current directory, that is put into the copy: at the
 * path it has in the tree, or at the path from the tree's root that follows its `=`, which a path outside the tree
 * must have. After `--` come the test files, by their paths in the tree: those of Vitest run as the copy's own, and
 * each `.scn` among them is played by the copy's `threshold run`, as C3 plays it. Each red test is named with what it
 * said, a scenario file by the line the runner gave it, and the last line counts them and says where each path landed.
 * A process that a run leaves alive in the copy is stopped as the run ends, and named. No break is made, no file of
 * the tree is written, nothing is recorded, and the copy is removed.
 */

/** The exit code: 0 when nothing is red, 1 when something is. `misuse` ends the call with 2. */
export function biteWith(args: string[], misuse: (why: string) => never): number {
  const cut = args.includes('--') ? args.indexOf('--') : args.length;
  const [paths, files] = [args.slice(1, cut), args.slice(cut + 1)];
  const flag = paths.find((word) => word.startsWith('-'));
  if (flag !== undefined) misuse(`--with goes with its paths, -- and the test files alone: ${flag} means nothing beside it`);
  if (paths.length === 0 || files.length === 0) misuse('--with needs a file or a folder to put into the copy, and after -- the test files to run there');
  const put = paths.map((word) => {
    const [from = '', to] = word.split('=');
    if (!existsSync(from)) misuse(`no file or folder ${from}`);
    const lands = relative(root, resolve(root, to ?? resolve(from))) || '.';
    if (lands.split(sep)[0] !== '..' && !isAbsolute(lands)) return { from, lands };
    return misuse(to === undefined ? `${from} is outside the tree: say where it lands, as ${from}=<path in the tree>` : `${to} is no path in the tree`);
  });

  const { folder, copy } = unpacked(false, misuse);
  for (const { from, lands } of put) cpSync(from, join(copy, lands), { recursive: true });
  readied(copy, readdirSync(copy, { recursive: true, encoding: 'utf8' }));
  const ended = (): void => stop(folder).forEach((line) => console.log(line));
  const scn = files.filter((file) => file.endsWith('.scn'));
  const specs = files.filter((file) => !file.endsWith('.scn'));
  const red: string[] = [];
  const unloaded: string[] = [];
  let ran = 0;

  if (specs.length > 0) {
    const run = vitest(undefined, specs, copy) ?? misuse('node_modules/.bin/vitest did not start · pnpm install --frozen-lockfile');
    ended();
    const none = run.broken.find((entry) => entry.startsWith(noReport));
    ran = run.tests.filter((test) => test.status !== 'skipped').length;
    if (none !== undefined || ran + run.broken.length === 0) misuse(`no test ran for ${specs.join(' ')}${none === undefined ? '' : ` · ${none}`}`);
    for (const test of run.tests) if (test.status === 'failed') red.push(`red: ${test.id} · ${run.said.get(test.id) ?? ''}`);
    unloaded.push(...run.broken.map((file) => `did not load: ${file}`));
    if (red.length + unloaded.length === 0 && run.exit !== 0) red.push(`red: the run ended in an error: Vitest exited ${run.exit ?? 'on a signal'}, and its report names no red test`);
  }
  if (scn.length > 0) {
    const run = spawnSync(join(copy, 'bin/threshold'), ['run', ...scn], { cwd: copy, encoding: 'utf8' });
    ended();
    if (run.error !== undefined) misuse(`bin/threshold did not start · ${run.error.message}`);
    const { detail, failures } = scenarios('C3', scn, { lines: `${run.stdout}${run.stderr}`.split('\n').filter((line) => line !== ''), exit: run.status });
    ran += Number(/^(\d+) files/.exec(detail)?.[1] ?? 0);
    red.push(...failures.map(({ what }) => `red: ${what}`));
  }

  for (const line of [...red, ...unloaded]) console.log(line);
  console.log(`${red.length} red of ${ran} run${unloaded.length > 0 ? `, ${unloaded.length} did not load` : ''} · in a copy with ${put.map(({ lands }) => lands).join(' ')} · nothing recorded`);
  return red.length + unloaded.length === 0 ? 0 : 1;
}
